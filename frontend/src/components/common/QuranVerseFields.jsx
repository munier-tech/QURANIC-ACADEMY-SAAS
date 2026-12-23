import { QURAN_SURAHS_REVERSED, getSurah } from '../../data/quranSurahs';

const QuranVerseFields = ({
  surah,
  fromVerse,
  toVerse,
  onChange,
  compact = false,
  surahLabel = 'Surah',
  fromLabel = 'From ayah',
  toLabel = 'To ayah',
}) => {
  const selectedSurah = getSurah(surah);
  const maximum = selectedSurah?.ayahCount;

  const updateVerse = (field, value) => {
    if (value === '') {
      onChange(field, '');
      return;
    }

    const number = Number(value);
    if (!Number.isInteger(number) || number < 1 || (maximum && number > maximum)) return;
    if (field === 'fromVerse' && toVerse && number > Number(toVerse)) return;
    if (field === 'toVerse' && fromVerse && number < Number(fromVerse)) return;
    onChange(field, value);
  };

  return (
    <div className={`grid grid-cols-1 gap-3 ${compact ? 'min-w-[420px] sm:grid-cols-3' : 'sm:grid-cols-3'}`}>
      <label className={`block font-medium text-gray-700 ${compact ? 'text-xs' : 'text-sm'}`}>
        {surahLabel}
        <select
          value={surah || ''}
          onChange={(event) => {
            onChange('surah', event.target.value);
            onChange('fromVerse', '');
            onChange('toVerse', '');
          }}
          className={`mt-1 block w-full rounded-md border border-gray-300 bg-white px-3 ${compact ? 'py-1.5 text-xs' : 'py-2'}`}
        >
          <option value="">Select a surah</option>
          {QURAN_SURAHS_REVERSED.map((item) => (
            <option key={item.number} value={item.name}>
              {item.number}. {item.name} — {item.arabic} ({item.ayahCount})
            </option>
          ))}
        </select>
      </label>
      <label className={`block font-medium text-gray-700 ${compact ? 'text-xs' : 'text-sm'}`}>
        {fromLabel}
        <input
          type="number"
          min="1"
          max={maximum}
          step="1"
          inputMode="numeric"
          value={fromVerse || ''}
          onChange={(event) => updateVerse('fromVerse', event.target.value)}
          disabled={!selectedSurah}
          className={`mt-1 block w-full rounded-md border border-gray-300 bg-white px-3 ${compact ? 'py-1.5 text-xs' : 'py-2'} disabled:bg-gray-100`}
        />
      </label>
      <label className={`block font-medium text-gray-700 ${compact ? 'text-xs' : 'text-sm'}`}>
        {toLabel}
        <input
          type="number"
          min={fromVerse || '1'}
          max={maximum}
          step="1"
          inputMode="numeric"
          value={toVerse || ''}
          onChange={(event) => updateVerse('toVerse', event.target.value)}
          disabled={!selectedSurah}
          className={`mt-1 block w-full rounded-md border border-gray-300 bg-white px-3 ${compact ? 'py-1.5 text-xs' : 'py-2'} disabled:bg-gray-100`}
        />
      </label>
      {selectedSurah && (
        <p className={`text-xs text-gray-500 sm:col-span-3 ${compact ? 'hidden' : ''}`}>
          {selectedSurah.name} has {selectedSurah.ayahCount} ayahs. Values above this limit are blocked.
        </p>
      )}
    </div>
  );
};

export default QuranVerseFields;
