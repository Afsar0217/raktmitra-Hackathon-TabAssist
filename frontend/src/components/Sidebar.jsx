import { NavLink } from 'react-router-dom';

const links = [
  { to: '/', label: 'Overview', icon: '◉' },
  { to: '/donors', label: 'Donors', icon: '◎' },
  { to: '/requests', label: 'Blood Requests', icon: '⊕' },
  { to: '/agent', label: 'AI Agent', icon: '◈' },
];

export default function Sidebar() {
  return (
    <aside className="w-60 shrink-0 bg-navy text-white flex flex-col min-h-full">
      <div className="px-5 py-6 border-b border-white/10">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-teal flex items-center justify-center font-bold text-navy text-sm">
            RM
          </div>
          <div className="text-left">
            <p className="font-bold text-base leading-tight">RaktMitra</p>
            <p className="text-[10px] text-white/50 uppercase tracking-widest">Blood Warriors</p>
          </div>
        </div>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1">
        {links.map((link) => (
          <NavLink
            key={link.to}
            to={link.to}
            end={link.to === '/'}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-teal/20 text-teal'
                  : 'text-white/70 hover:bg-white/5 hover:text-white'
              }`
            }
          >
            <span className="text-base opacity-80">{link.icon}</span>
            {link.label}
          </NavLink>
        ))}
      </nav>

      <div className="px-5 py-4 border-t border-white/10 text-xs text-white/40">
        <p>AI for Good 2.0</p>
        <p className="mt-0.5">Blend360 × HackCulture</p>
      </div>
    </aside>
  );
}
