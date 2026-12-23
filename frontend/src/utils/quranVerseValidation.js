import { getSurah } from '../data/quranSurahs';

export const validateQuranVerseRange = ({ surah, fromVerse, toVerse }) => {
  if ((fromVerse == null || fromVerse === '') && (toVerse == null || toVerse === '')) return '';
  if (fromVerse == null || fromVerse === '' || toVerse == null || toVerse === '') {
    return 'Enter both the starting and ending ayah numbers.';
  }

  const selectedSurah = getSurah(surah);
  if (!selectedSurah) return 'Select a valid Quran surah.';

  const from = Number(fromVerse);
  const to = Number(toVerse);
  if (
    !Number.isInteger(from) ||
    !Number.isInteger(to) ||
    from < 1 ||
    to < from ||
    to > selectedSurah.ayahCount
  ) {
    return `Ayah numbers must be between 1 and ${selectedSurah.ayahCount}, and the end cannot precede the start.`;
  }

  return '';
};
