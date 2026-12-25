import { useId, useState, type ChangeEvent } from 'react'
import { downloadCertificatePdf } from '../certificatePdf'
import { SCAN_TYPES, cancelCertificate, downloadScan, uploadScan } from '../certificateScans'
import {
  CERTIFICATE_COLUMNS,
  STATUS_LABELS,
  statusOf,
  type Certificate,
  type CertificateStatus,
} from '../certificates'
import { describeError } from '../errors'
import { ActionButton } from '../forms'
import { formatDate } from '../format'
import { Pending } from '../Pending'
import { supabase } from '../supabase'
import { useLoad } from '../useLoad'
import { loadActiveMembers, type Named } from './data'

type CertificateWithMember = Certificate & { member: Named }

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

/** What is left to do, for the number in the menu. */
export const countOpen = ({ ready, certificates }: Awaited<ReturnType<typeof loadCertificates>>) =>
  ready.length + certificates.filter((certificate) => statusOf(certificate) === 'waiting').length

const createPdf = (certificate: Certificate, name: string) =>
  downloadCertificatePdf({
    name,
    number: certificate.number,
    createdOn: certificate.created_on,
    contributionUsed: certificate.contribution_used,
    attendanceUsed: certificate.attendance_used,
  })

export function CertificatesPage({ ownId, onChange }: { ownId: string; onChange: () => void }) {
  const { state, reload } = useLoad(loadCertificates, '')
  const [notice, setNotice] = useState('')
  if (state.status !== 'ready') return <Pending failed={state.status === 'failed'} retry={reload} />
  const { ready, certificates } = state.data

  function finish(text: string) {
    setNotice(text)
    reload()
    onChange()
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
      <>
        {list.length === 0 && <p>Zurzeit keine.</p>}
        <ul className="entries">
          {list.map((certificate) => (
            <CertificateEntry key={certificate.id} certificate={certificate} finish={finish} />
          ))}
        </ul>
      </>
    )
  }

  return (
    <>
      <h2>Zertifikate</h2>
      {notice && <p role="status">{notice}</p>}

      <h3>Auszustellen ({ready.length})</h3>
      {ready.length === 0 && <p>Zurzeit hat niemand genug Punkte.</p>}
      <ul className="entries">
        {ready.map((member) => (
          <li key={member.id}>
            <div>
              <a href={`#mitglieder/${member.id}`}>{member.name}</a>
              {member.id === ownId ? (
                <span className="hint">Dein eigenes Zertifikat muss ein anderer Admin erstellen.</span>
              ) : (
                <ActionButton
                  small
                  confirm={`Zertifikat für ${member.name} erstellen? Die Nummer wird vergeben und 100 Punkte werden verbucht.`}
                  onClick={() => create(member)}
                >
                  Zertifikat erstellen
                </ActionButton>
              )}
            </div>
          </li>
        ))}
      </ul>

      <h3>{STATUS_LABELS.waiting}</h3>
      {section('waiting')}
      <h3>{STATUS_LABELS.issued}</h3>
      {section('issued')}
      <details>
        <summary>{STATUS_LABELS.cancelled}</summary>
        {section('cancelled')}
      </details>
    </>
  )
}

type EntryProps = { certificate: CertificateWithMember; finish: (notice: string) => void }

function CertificateEntry({ certificate, finish }: EntryProps) {
  const { number, member } = certificate
  const status = statusOf(certificate)

  return (
    <li>
      <div>
        <a href={`#mitglieder/${member.id}`}>{member.name}</a>
        <span className="hint">
          Nr. {number} · erstellt am {formatDate(certificate.created_on)} · {certificate.contribution_used} Mitarbeit,{' '}
          {certificate.attendance_used} Teilnahme
        </span>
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
              small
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
      </div>
    </li>
  )
}

function UploadButton({ label, onFile }: { label: string; onFile: (file: File) => Promise<void> }) {
  const id = useId()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function choose(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget
    const file = input.files?.[0]
    if (!file) return
    setBusy(true)
    setError('')
    try {
      await onFile(file)
    } catch (reason) {
      setError(describeError(reason))
    }
    input.value = '' // so that the same file can be chosen again
    setBusy(false)
  }

  return (
    <>
      <input id={id} className="upload" type="file" accept={SCAN_TYPES} disabled={busy} onChange={choose} />
      <label htmlFor={id} className="upload-label">
        {busy ? 'Wird hochgeladen …' : label}
      </label>
      {error && <p role="alert">{error}</p>}
    </>
  )
}
