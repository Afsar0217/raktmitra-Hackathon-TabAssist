import { Link } from 'react-router-dom';
import BrandLogo from './BrandLogo';

export default function Footer({ variant = 'full' }) {
  if (variant === 'minimal') {
    return (
      <footer className="border-t border-outline-variant/40 bg-surface py-5 mt-auto">
        <div className="container-app flex flex-wrap items-center justify-between gap-4 text-xs text-text-body">
          <span className="opacity-80">© Blood Warriors 2026 · RaktMitra coordinator platform</span>
          <div className="flex flex-wrap gap-4">
            <a href="#" className="underline hover:text-primary-container transition-colors">
              Terms of Service
            </a>
            <a href="#" className="underline hover:text-primary-container transition-colors">
              Privacy Policy
            </a>
            <a
              href="mailto:contact@bloodwarriors.in"
              className="underline hover:text-primary-container transition-colors"
            >
              Contact Support
            </a>
          </div>
        </div>
      </footer>
    );
  }

  return (
    <footer className="bg-navy text-white/80 py-12 mt-16">
      <div className="container-app">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-8">
          <div>
            <div className="[&_p]:text-white [&_p:first-child]:text-white">
              <BrandLogo to="/" sublabel="Blood Warriors" />
            </div>
            <p className="text-sm mt-4 leading-relaxed opacity-70">
              AI-powered donor retention and care coordination for Thalassemia fighters across India.
            </p>
          </div>
          <div>
            <p className="text-label-caps text-white/50 mb-3">Contact</p>
            <p className="text-sm">contact@bloodwarriors.in</p>
            <p className="text-sm mt-1">+91 62814 77836</p>
          </div>
          <div>
            <p className="text-label-caps text-white/50 mb-3">Links</p>
            <a
              href="https://www.bloodwarriors.in/"
              target="_blank"
              rel="noreferrer"
              className="text-sm block hover:text-white transition-colors"
            >
              bloodwarriors.in
            </a>
            <a href="#how-it-works" className="text-sm block mt-2 hover:text-white transition-colors">
              How it works
            </a>
          </div>
        </div>
        <div className="border-t border-white/10 pt-6 flex flex-wrap items-center justify-between gap-4 text-xs opacity-50">
          <span>© Blood Warriors 2026 · RaktMitra · AI for Good 2.0</span>
          <span>Secure cloud-hosted platform</span>
        </div>
      </div>
    </footer>
  );
}
