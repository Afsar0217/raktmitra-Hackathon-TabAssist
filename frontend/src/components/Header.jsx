export default function Header({ title, subtitle, action, badge }) {
  return (
    <header className="mb-8">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div className="border-l-4 border-l-primary-container pl-4">
          {badge && (
            <p className="text-label-caps text-primary-container mb-1">{badge}</p>
          )}
          <h1 className="text-headline-md text-text-heading">{title}</h1>
          {subtitle && (
            <p className="text-sm text-text-body mt-2 max-w-2xl leading-relaxed">{subtitle}</p>
          )}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
    </header>
  );
}
