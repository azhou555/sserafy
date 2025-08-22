import { PaidGate } from '../components/billing/PaidGate';

export const Lessons = () => {
  return (
    <PaidGate feature="the curated learning path and lessons">
      <div className="max-w-6xl mx-auto p-6">
        <h1 className="text-3xl font-bold mb-8">Lessons & Learning Path</h1>
        <div className="space-y-8">
          <div className="bg-white p-6 rounded-lg shadow-md">
            <h2 className="text-xl font-semibold mb-4">Beginner Path</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="border rounded-lg p-4">
                <h3 className="font-medium mb-2">Basic Chords</h3>
                <p className="text-sm text-gray-600">Learn essential open chords</p>
              </div>
              <div className="border rounded-lg p-4">
                <h3 className="font-medium mb-2">Strumming Patterns</h3>
                <p className="text-sm text-gray-600">Master rhythm and timing</p>
              </div>
              <div className="border rounded-lg p-4">
                <h3 className="font-medium mb-2">First Songs</h3>
                <p className="text-sm text-gray-600">Play your first complete songs</p>
              </div>
            </div>
          </div>
          
          <div className="bg-white p-6 rounded-lg shadow-md">
            <h2 className="text-xl font-semibold mb-4">Intermediate Path</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="border rounded-lg p-4">
                <h3 className="font-medium mb-2">Barre Chords</h3>
                <p className="text-sm text-gray-600">Expand your chord vocabulary</p>
              </div>
              <div className="border rounded-lg p-4">
                <h3 className="font-medium mb-2">Lead Guitar</h3>
                <p className="text-sm text-gray-600">Learn scales and soloing</p>
              </div>
              <div className="border rounded-lg p-4">
                <h3 className="font-medium mb-2">Music Theory</h3>
                <p className="text-sm text-gray-600">Understand how music works</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </PaidGate>
  );
};