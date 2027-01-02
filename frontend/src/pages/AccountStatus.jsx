import { useT } from '../store/langStore'

export default function AccountStatus({ status, reason }) {
  const t = useT()
  const waPhone = import.meta.env.VITE_SUPPORT_WA_NUMBER || ''
  const tel = import.meta.env.VITE_SUPPORT_PHONE || ''
  const wa = 'https://wa.me/' + waPhone.replace(/^\+|[\s-]/g, '')
  const title = status === 'rejected' ? (t('rejected_title') || 'Lahad dar loo rakay') : status === 'suspended' ? (t('suspended_title') || 'Lahaaga') : (t('pending_title') || 'Fadlan sug maamule')
  const desc = status === 'rejected'
    ? (reason ? (t('rejected_desc') || 'Reason: ') + reason : t('rejected_desc') || '')
    : status === 'suspended' ? t('suspended_desc') || '' : t('pending_desc') || 'Inta account-kaaga la ansixinayo, fadlan sug. Haddii aad u baahan tahay caawimo, nala soo xidhiidh WhatsApp ama telefoon.'
  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 text-center">
      <h1 className="text-2xl font-bold mb-2">{title}</h1>
      <p className="mb-4">{desc}</p>
      {wa && <a href={wa} target="_blank" rel="noreferrer" className="inline-block px-4 py-2 bg-green-600 text-white rounded mb-2">WhatsApp</a>}
      {tel && <a href={'tel:' + tel} className="inline-block px-4 py-2 bg-blue-600 text-white rounded">{tel}</a>}
    </div>
  )
}
