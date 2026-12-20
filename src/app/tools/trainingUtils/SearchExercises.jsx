"use client";

import { useMemo, useState } from 'react';
import catalog from '@/data/movekit-catalog.json';
import { displayName, searchCatalog } from '@/lib/movekit-search.mjs';

const options = field => [...new Set(catalog.exercises.flatMap(exercise => exercise[field]))].sort();
const muscles = [...new Set([...options('primaryMuscles'), ...options('secondaryMuscles')])].sort();
const equipmentOptions = options('equipment');
const patterns = options('movementPattern');
const difficulties = ['beginner', 'intermediate', 'advanced'];
const PAGE_SIZE = 30;
const selectClass = "mt-1 w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-3 text-slate-100 focus:outline-none focus:ring-2 focus:ring-orange-400";
const titleCase = text => text.charAt(0).toUpperCase() + text.slice(1);

function Filter({ label, value, setValue, choices, all }) {
  return (
    <label className="block text-sm font-medium text-slate-300">
      {label}
      <select className={selectClass} value={value} onChange={event => setValue(event.target.value)}>
        <option value="">{all}</option>
        {choices.map(choice => <option key={choice} value={choice}>{titleCase(choice)}</option>)}
      </select>
    </label>
  );
}

export default function SearchExercises() {
  const [query, setQuery] = useState('');
  const [muscle, setMuscle] = useState('');
  const [equipment, setEquipment] = useState('');
  const [pattern, setPattern] = useState('');
  const [difficulty, setDifficulty] = useState('');
  const [locale, setLocale] = useState('en');
  const [visible, setVisible] = useState(PAGE_SIZE);
  const filtered = useMemo(() => searchCatalog(catalog.exercises, { query, muscle, equipment, pattern, difficulty, locale }), [query, muscle, equipment, pattern, difficulty, locale]);
  const update = setter => value => { setter(value); setVisible(PAGE_SIZE); };
  const reset = () => { setQuery(''); setMuscle(''); setEquipment(''); setPattern(''); setDifficulty(''); setVisible(PAGE_SIZE); };

  return (
    <section className="mx-auto max-w-6xl text-slate-100">
      <div className="mb-8">
        <h1 className="text-3xl sm:text-5xl font-bold tracking-tight">Exercise library</h1>
        <p className="mt-3 text-base text-slate-300">Find exercises by name, muscles, equipment and movement pattern.</p>
        <p className="mt-2 text-sm text-slate-400">
          Exercise data by <a href="https://movekit.com" target="_blank" rel="noreferrer" className="underline">MoveKit</a>, licensed under <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer" className="underline">CC BY 4.0</a> (metadata adapted).
        </p>
      </div>

      <div className="rounded-2xl border border-slate-700 bg-slate-800/60 p-4 sm:p-6 space-y-4">
        <div className="grid gap-4 sm:grid-cols-[1fr_200px]">
          <label className="block text-sm font-medium text-slate-300">
            Exercise name
            <input type="search" className={selectClass} placeholder="Bench press, sentadilla, agachamento…" value={query} onChange={event => update(setQuery)(event.target.value)} />
          </label>
          <label className="block text-sm font-medium text-slate-300">
            Exercise names
            <select value={locale} className={selectClass} onChange={event => update(setLocale)(event.target.value)}>
              <option value="en">English</option><option value="es">Español</option><option value="pt-BR">Português (Brasil)</option>
            </select>
          </label>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Filter label="Muscle" all="All muscles" choices={muscles} value={muscle} setValue={update(setMuscle)} />
          <Filter label="Equipment" all="All equipment" choices={equipmentOptions} value={equipment} setValue={update(setEquipment)} />
          <Filter label="Movement" all="All movements" choices={patterns} value={pattern} setValue={update(setPattern)} />
          <Filter label="Difficulty" all="All levels" choices={difficulties} value={difficulty} setValue={update(setDifficulty)} />
        </div>
        <div className="flex items-center justify-between gap-4">
          <p className="text-sm text-slate-300" role="status">{filtered.length} of {catalog.count} exercises</p>
          <button type="button" onClick={reset} className="text-sm font-medium text-orange-300 hover:text-orange-200 underline">Clear filters</button>
        </div>
      </div>

      {filtered.length ? (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.slice(0, visible).map(exercise => (
            <details key={exercise.id} className="rounded-xl border border-slate-700 bg-slate-800/55 p-5">
              <summary className="cursor-pointer">
                <span className="font-semibold text-lg text-white">{displayName(exercise, locale)}</span>
                {locale !== 'en' && <span className="block mt-1 text-xs text-slate-400">{exercise.name}</span>}
                <span className="block mt-3 text-sm text-orange-300">{exercise.primaryMuscles.join(' · ')}</span>
                <span className="block mt-1 text-sm text-slate-300">{exercise.equipment.join(' · ')}</span>
                <span className="block mt-2 text-xs text-slate-400 capitalize">{exercise.difficulty} · {exercise.movementPattern.join(' · ')}</span>
              </summary>
              <dl className="mt-4 border-t border-slate-700 pt-4 space-y-2 text-sm">
                <div><dt className="text-slate-400">Secondary muscles</dt><dd>{exercise.secondaryMuscles.join(', ') || 'Not specified'}</dd></div>
                <div><dt className="text-slate-400">Movement</dt><dd className="capitalize">{[exercise.mechanic, exercise.forceType, exercise.isUnilateral ? 'unilateral' : null].filter(Boolean).join(' · ') || 'Not specified'}</dd></div>
                {!!exercise.aliases.length && <div><dt className="text-slate-400">Also known as</dt><dd>{exercise.aliases.join(', ')}</dd></div>}
                <div className="text-slate-400">Catalog ID: {exercise.id}</div>
              </dl>
            </details>
          ))}
        </div>
      ) : <p className="my-12 text-center text-slate-300">No matching exercises. Try a different name or filter.</p>}
      {filtered.length > visible && <button type="button" onClick={() => setVisible(n => n + PAGE_SIZE)} className="mx-auto mt-8 block rounded-xl bg-orange-600 px-6 py-3 font-semibold text-white hover:bg-orange-500">Show more exercises</button>}
    </section>
  );
}
