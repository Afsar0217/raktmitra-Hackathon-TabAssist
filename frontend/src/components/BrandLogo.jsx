import { Droplet } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function BrandLogo({ to = '/', sublabel = 'Blood Warriors', size = 'md' }) {
  const iconSize = size === 'lg' ? 'w-11 h-11' : 'w-9 h-9';
  const textSize = size === 'lg' ? 'text-xl' : 'text-base';

  const content = (
    <div className="flex items-center gap-2.5">
      <div
        className={`${iconSize} rounded-lg bg-primary-container flex items-center justify-center shrink-0`}
      >
        <Droplet className="w-5 h-5 text-white fill-white/20" strokeWidth={2} />
      </div>
      <div className="text-left leading-tight">
          <p className={`font-display font-bold ${textSize} text-primary-container`}>RaktMitra</p>
        <p className="text-label-caps text-on-surface-variant opacity-80">{sublabel}</p>
      </div>
    </div>
  );

  if (to) {
    return (
      <Link to={to} className="hover:opacity-90 transition-opacity">
        {content}
      </Link>
    );
  }
  return content;
}
