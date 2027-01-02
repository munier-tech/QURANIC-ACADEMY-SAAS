import { useT } from '../store/langStore'
export default function PendingApproval() {
  const t = useT()
  const phone = 'REPLACE_WITH_OFFICIAL_NUMBER'
  const wa = 'https://wa.me/' + phone + '?text=' + encodeURIComponent('Asc, waxaan u baahanahay caawimo ku saabsan account-kayga Quranic Academy oo sugaya ansixin.')
  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 text-center">
      <h1 className="text-2xl font-bold mb-2">{t('pending_title') || 'Fadlan sug maamule'}</h1>
      <p className="mb-4">{t('pending_desc') || 'Inta account-kaaga la ansixinayo, fadlan sug. Haddii aad u baahan tahay caawimo, nala soo xidhiidh WhatsApp ama telefoon.'}</p>
      <div className="flex gap-3">
        <a href={wa} target="_blank" rel="noreferrer" className="px-4 py-2 bg-green-600 text-white rounded">WhatsApp</a>
        <a href={'tel:' + phone} className="px-4 py-2 bg-blue-600 text-white rounded">{phone}</a>
      </div>
    </div>
  )
}
