/** Lightweight markdown: **bold**, bullet lines, paragraphs. */
function renderInline(text) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={i} className="font-semibold text-text-heading">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return part;
  });
}

export default function AgentMessageText({ text }) {
  if (!text) return null;
  const lines = text.split('\n');

  return (
    <div className="space-y-1.5">
      {lines.map((line, i) => {
        const trimmed = line.trim();
        if (!trimmed) return <div key={i} className="h-1" />;
        if (trimmed.startsWith('- ')) {
          return (
            <p key={i} className="pl-3 text-sm leading-relaxed">
              <span className="text-primary-container mr-1.5">•</span>
              {renderInline(trimmed.slice(2))}
            </p>
          );
        }
        return (
          <p key={i} className="text-sm leading-relaxed">
            {renderInline(line)}
          </p>
        );
      })}
    </div>
  );
}
