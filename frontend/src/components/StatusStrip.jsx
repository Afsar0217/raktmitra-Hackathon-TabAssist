import { isMockMode } from '../services/api';

export default function StatusStrip() {
  const mock = isMockMode();
  return (
    <div
      className={`text-center text-xs font-mono py-2 border-b ${
        mock
          ? 'bg-error-container/30 text-on-surface-variant border-outline-variant/40'
          : 'bg-surface-container text-on-surface-variant border-outline-variant/30'
      }`}
    >
      {mock ? (
        <>
          <span className="font-bold">Demo Mode</span>
          <span className="mx-2 opacity-40">|</span>
          Mock data — set VITE_API_URL for live AWS
        </>
      ) : (
        <>
          <span className="font-bold text-success">Live on AWS</span>
          <span className="mx-2 opacity-40">|</span>
          DynamoDB + ML risk scores · Bedrock Haiku agent · Twilio SMS
        </>
      )}
    </div>
  );
}
