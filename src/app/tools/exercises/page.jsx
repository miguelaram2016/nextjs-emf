import Link from 'next/link';
import SearchExercises from '../trainingUtils/SearchExercises';

export const metadata = {
  title: 'Exercise Library | El Mar Fitness',
  description: 'Browse and filter exercises by muscle, equipment, movement and difficulty.',
};

export default function ExercisesPage() {
  return (
    <main className="min-h-screen px-4 pt-32 pb-16 sm:px-8">
      <div className="mx-auto max-w-6xl mb-6">
        <Link href="/tools" className="text-sm font-medium text-orange-300 hover:underline">← All fitness tools</Link>
      </div>
      <SearchExercises />
    </main>
  );
}
