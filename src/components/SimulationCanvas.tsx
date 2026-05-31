'use client';

import dynamic from 'next/dynamic';

const StageComponent = dynamic(() => import('./StageComponent'), {
  ssr: false,
  loading: () => (
    <div className="flex-1 flex items-center justify-center bg-gray-900 text-gray-500">
      Loading canvas...
    </div>
  ),
});

export default function SimulationCanvas() {
  return <StageComponent />;
}
