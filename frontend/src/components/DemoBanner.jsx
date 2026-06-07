import { isMockMode } from '../services/api';

export default function DemoBanner() {
  if (isMockMode()) {
    return (
      <div className="bg-amber-50 border-b border-amber-200 px-4 py-2 text-center text-sm text-amber-900">
        <span className="font-semibold">Demo Mode</span>
        <span className="mx-2 opacity-40">|</span>
        Mock data · Set <code className="font-mono text-xs bg-amber-100 px-1 rounded">VITE_API_URL</code> for live AWS
      </div>
    );
  }
  return (
    <div className="bg-teal-50 border-b border-teal-200 px-4 py-2 text-center text-sm text-teal-900">
      <span className="font-semibold">Live AWS</span>
      <span className="mx-2 opacity-40">|</span>
      DynamoDB + ML risk scores · Bedrock Haiku agent
    </div>
  );
}
