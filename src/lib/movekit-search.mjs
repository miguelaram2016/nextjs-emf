export const normalizeExerciseText = value => String(value).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

export function displayName(exercise, locale = 'en') {
  return exercise.localized?.[locale]?.name || exercise.name;
}

export function searchCatalog(exercises, { query = '', muscle = '', equipment = '', pattern = '', difficulty = '', locale = 'en' } = {}) {
  const terms = normalizeExerciseText(query).split(/\s+/).filter(Boolean);
  return exercises.filter(exercise => {
    const names = [exercise.name, ...exercise.aliases, ...Object.values(exercise.localized || {}).flatMap(translation => [translation.name, ...translation.aliases])];
    const haystack = normalizeExerciseText([...names, ...exercise.primaryMuscles, ...exercise.secondaryMuscles, ...exercise.equipment, ...exercise.movementPattern].join(' '));
    return terms.every(term => haystack.includes(term)) &&
      (!muscle || [...exercise.primaryMuscles, ...exercise.secondaryMuscles].includes(muscle)) &&
      (!equipment || exercise.equipment.includes(equipment)) &&
      (!pattern || exercise.movementPattern.includes(pattern)) &&
      (!difficulty || exercise.difficulty === difficulty);
  }).sort((a, b) => displayName(a, locale).localeCompare(displayName(b, locale), locale));
}
