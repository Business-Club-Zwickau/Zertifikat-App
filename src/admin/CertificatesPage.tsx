import { useState } from 'react'
import { downloadCertificatePdf } from '../certificates/certificatePdf'
import {
  CERTIFICATE_COLUMNS,
  STATUS_LABELS,
  statusOf,
  type Certificate,
  type CertificateStatus,
} from '../certificates/certificates'
import { SCAN_TYPES, cancelCertificate, downloadScan, uploadScan } from '../certificates/certificateScans'
import { InputError } from '../shared/errors'
import { formatDate } from '../shared/format'
import { ActionButton, ActionForm, Field } from '../shared/forms'
import { Pending } from '../shared/Pending'
import { supabase } from '../shared/supabase'
import { Badge, Fold, List, Page, Panel, Row } from '../shared/ui'
import { UploadButton } from '../shared/UploadButton'
import { useLoad } from '../shared/useLoad'
import { BACK_TO_MENU, loadActiveMembers, type Named } from './data'

type CertificateWithMember = Certificate & { member: Named }
/** Stays for five years after issuing, even if the member is deleted. */
type CertificateRecord = { number: string; name: string; issued_on: string }

export async function loadCertificates() {
  const [members, balances, certificates] = await Promise.all([
    loadActiveMembers(),
    supabase
      .from('member_balances')
      .select('member_id')
      .eq('certificate_possible', true)
      .overrideTypes<{ member_id: string }[], { merge: false }>()
      .throwOnError(),
    supabase
      .from('certificates')
      .select(`${CERTIFICATE_COLUMNS}, member:members(id, name)`)
      .order('number', { ascending: false })
      .overrideTypes<CertificateWithMember[], { merge: false }>()
      .throwOnError(),
  ])
  const ready = new Set(balances.data.map((balance) => balance.member_id))
  return { ready: members.filter((member) => ready.has(member.id)), certificates: certificates.data }
}

/** What is left to do, for the overview. */
export const countOpen = ({ ready, certificates }: Awaited<ReturnType<typeof loadCertificates>>) =>
  ready.length + certificates.filter((certificate) => statusOf(certificate) === 'waiting').length

const createPdf = (certificate: Certificate, name: string) =>
  downloadCertificatePdf({
    name,
    number: certificate.number,
    createdOn: certificate.created_on,
    items: certificate.items,
  })

export function CertificatesPage({ ownId }: { ownId: string }) {
  const { state, reload } = useLoad(loadCertificates, '')
  const [notice, setNotice] = useState('')
  if (state.status !== 'ready') return <Pending failed={state.status === 'failed'} retry={reload} />
  const { ready, certificates } = state.data

  function finish(text: string) {
    setNotice(text)
    reload()
  }

  async function create(member: Named) {
    const { data } = await supabase
      .rpc('create_certificate', { p_member_id: member.id })
      .single<Certificate>()
      .throwOnError()
    const created = `Zertifikat Nr. ${data.number} für ${member.name} ist erstellt.`
    try {
      await createPdf(data, member.name)
      finish(`${created} Drucke die PDF aus, lass sie unterschreiben und lade den Scan hier hoch.`)
    } catch {
      // The certificate exists, only the file is missing.
      finish(`${created} Die PDF ließ sich nicht erzeugen. Versuch es unten über „PDF drucken“ noch einmal.`)
    }
  }

  const section = (status: CertificateStatus) => {
    const list = certificates.filter((certificate) => statusOf(certificate) === status)
    return (
      <List empty="Zurzeit keine.">
        {list.map((certificate) => (
          <CertificateEntry key={certificate.id} certificate={certificate} finish={finish} />
        ))}
      </List>
    )
  }

  return (
    <Page title="Zertifikate" lead="Vom Erstellen bis zum unterschriebenen Scan" back={BACK_TO_MENU}>
      {notice && <p role="status">{notice}</p>}

      <h2>Auszustellen</h2>
      <List empty="Zurzeit hat niemand genug Punkte.">
        {ready.map((member) => (
          <Row
            key={member.id}
            title={<a href={`#mitglieder/${member.id}`}>{member.name}</a>}
            detail={member.id === ownId && 'Dein eigenes Zertifikat muss ein anderer Admin erstellen.'}
          >
            {member.id !== ownId && (
              <ActionButton
                small
                confirm={`Zertifikat für ${member.name} erstellen? Die Nummer wird vergeben und 100 Punkte werden verbucht.`}
                onClick={() => create(member)}
              >
                Zertifikat erstellen
              </ActionButton>
            )}
          </Row>
        ))}
      </List>

      <h2>{STATUS_LABELS.waiting}</h2>
      {section('waiting')}
      <h2>{STATUS_LABELS.issued}</h2>
      {section('issued')}
      <Fold title={STATUS_LABELS.cancelled}>{section('cancelled')}</Fold>

      <h2>Echtheit prüfen</h2>
      <ProofCheck />
    </Page>
  )
}

/** "Nr. 2028-1 " is meant as "2028-001". */
export function certificateNumber(input: string) {
  const [, year, number] = /(\d{4})\s*-\s*(\d+)/.exec(input) ?? []
  return year && `${year}-${number.replace(/^0+/, '').padStart(3, '0')}`
}

function ProofCheck() {
  const [result, setResult] = useState<{ number: string; record: CertificateRecord | null }>()
  return (
    <Panel>
      <p>
        Fragt jemand mit der Nummer bei euch nach, bestätige nur, ob das Zertifikat echt ist. Nenn von dir aus keinen
        Namen, sondern lass ihn dir nennen und vergleiche.
      </p>
      <ActionForm
        submitLabel="Prüfen"
        success=""
        onSubmit={async (value) => {
          setResult(undefined)
          const number = certificateNumber(value('number'))
          if (!number) throw new InputError('Schreib die Nummer so, wie sie auf dem Zertifikat steht: 2028-001.')
          const { data } = await supabase
            .from('certificate_records')
            .select('number, name, issued_on')
            .eq('number', number)
            .maybeSingle<CertificateRecord>()
            .throwOnError()
          setResult({ number, record: data })
        }}
      >
        <Field label="Zertifikatsnummer" name="number" placeholder="2028-001" autoComplete="off" />
      </ActionForm>
      {result && !result.record && (
        <p role="alert">
          Kein gültiges Zertifikat mit der Nummer {result.number}. Es wurde nie ausgestellt, ist storniert oder der
          Nachweis ist abgelaufen.
        </p>
      )}
      {result?.record && (
        <>
          <p role="status">
            Echt: Zertifikat Nr. {result.number} für <strong>{result.record.name}</strong>, ausgestellt am{' '}
            {formatDate(result.record.issued_on)}.
          </p>
          <ActionButton
            quiet
            confirm={
              `Nachweis zu Zertifikat Nr. ${result.number} löschen? Danach lässt sich die Echtheit nicht mehr ` +
              'bestätigen. Das lässt sich nicht rückgängig machen.'
            }
            onClick={async () => {
              await supabase.from('certificate_records').delete().eq('number', result.number).throwOnError()
              setResult(undefined)
            }}
          >
            Nachweis löschen (nur nach einem Widerspruch)
          </ActionButton>
        </>
      )}
    </Panel>
  )
}

type EntryProps = { certificate: CertificateWithMember; finish: (notice: string) => void }

function CertificateEntry({ certificate, finish }: EntryProps) {
  const { number, member } = certificate
  const status = statusOf(certificate)

  return (
    <Row
      title={<a href={`#mitglieder/${member.id}`}>{member.name}</a>}
      detail={
        `Erstellt am ${formatDate(certificate.created_on)} · ` +
        `${certificate.contribution_used} Mitarbeit, ${certificate.attendance_used} Teilnahme`
      }
      after={<Badge>Nr. {number}</Badge>}
    >
      {status === 'waiting' && (
        <ActionButton small onClick={() => createPdf(certificate, member.name)}>
          PDF drucken
        </ActionButton>
      )}
      {status === 'issued' && (
        <ActionButton small onClick={() => downloadScan(certificate)}>
          Scan herunterladen
        </ActionButton>
      )}
      {status !== 'cancelled' && (
        <>
          <UploadButton
            accept={SCAN_TYPES}
            label={status === 'waiting' ? 'Unterschriebenen Scan hochladen' : 'Scan ersetzen'}
            onFile={async (file) => {
              await uploadScan(certificate, file)
              finish(
                status === 'waiting'
                  ? `Zertifikat Nr. ${number} ist ausgestellt. ${member.name} kann es jetzt herunterladen.`
                  : `Der Scan zu Zertifikat Nr. ${number} ist ersetzt.`,
              )
            }}
          />
          <ActionButton
            quiet
            confirm={
              `Zertifikat Nr. ${number} von ${member.name} stornieren? Die Punkte werden zurückgebucht` +
              `${status === 'issued' ? ' und der Scan wird gelöscht' : ''}. Das lässt sich nicht rückgängig machen.`
            }
            onClick={async () => {
              await cancelCertificate(certificate)
              finish(`Zertifikat Nr. ${number} ist storniert, die Punkte sind zurückgebucht.`)
            }}
          >
            Stornieren
          </ActionButton>
        </>
      )}
    </Row>
  )
}
