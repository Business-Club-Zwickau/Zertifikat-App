import { useState } from 'react'
import { downloadCertificatePdf } from '../certificatePdf'
import { SCAN_TYPES, cancelCertificate, downloadScan, uploadScan } from '../certificateScans'
import { CERTIFICATE_COLUMNS, STATUS_LABELS, statusOf, type Certificate, type CertificateStatus } from '../certificates'
import { ActionButton } from '../forms'
import { formatDate } from '../format'
import { Pending } from '../Pending'
import { supabase } from '../supabase'
import { Badge, Fold, List, Page, Row } from '../ui'
import { UploadButton } from '../UploadButton'
import { useLoad } from '../useLoad'
import { BACK_TO_MENU, loadActiveMembers, type Named } from './data'

type CertificateWithMember = Certificate & { member: Named }
/** What stays of an issued certificate after its member was deleted. */
type FormerCertificate = { number: string; name: string; created_on: string }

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

async function loadPage() {
  const [open, former] = await Promise.all([
    loadCertificates(),
    supabase
      .from('former_certificates')
      .select('number, name, created_on')
      .order('number', { ascending: false })
      .overrideTypes<FormerCertificate[], { merge: false }>()
      .throwOnError(),
  ])
  return { ...open, former: former.data }
}

export function CertificatesPage({ ownId }: { ownId: string }) {
  const { state, reload } = useLoad(loadPage, '')
  const [notice, setNotice] = useState('')
  if (state.status !== 'ready') return <Pending failed={state.status === 'failed'} retry={reload} />
  const { ready, certificates, former } = state.data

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
      <Fold title="Gelöschte Mitglieder">
        <p>Diese Zertifikate sind weiter gültig. Nummer, Name und Datum bleiben, damit du sie bestätigen kannst.</p>
        <List empty="Zurzeit keine.">
          {former.map(({ number, name, created_on }) => (
            <Row
              key={number}
              title={name}
              detail={`Erstellt am ${formatDate(created_on)}`}
              after={<Badge>Nr. {number}</Badge>}
            >
              <ActionButton
                quiet
                confirm={
                  `Eintrag zu Zertifikat Nr. ${number} von ${name} löschen? Danach lässt sich die Echtheit nicht mehr ` +
                  'bestätigen. Das lässt sich nicht rückgängig machen.'
                }
                onClick={async () => {
                  await supabase.from('former_certificates').delete().eq('number', number).throwOnError()
                  finish(`Der Eintrag zu Zertifikat Nr. ${number} ist gelöscht.`)
                }}
              >
                Eintrag löschen
              </ActionButton>
            </Row>
          ))}
        </List>
      </Fold>
    </Page>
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
