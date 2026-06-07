import { Link } from 'react-router-dom';
import {
  Activity,
  Brain,
  MessageSquare,
  Shield,
  Users,
  Zap,
  ArrowRight,
  Heart,
} from 'lucide-react';
import TopNav from '../components/TopNav';
import Footer from '../components/Footer';

const stats = [
  { value: '4,910', label: 'Donors tracked', icon: Users },
  { value: '679', label: 'High risk flagged', icon: Activity },
  { value: 'Real', label: 'Blood Warriors data', icon: Heart },
  { value: '84', label: 'Patients on bridge care', icon: Shield },
];

const steps = [
  {
    icon: Brain,
    title: 'Risk scoring',
    desc: 'Every donor is scored for dropout risk so coordinators know who to reach out to first.',
  },
  {
    icon: Zap,
    title: 'Smart donor matching',
    desc: 'Blood requests instantly surface the best eligible donors, ranked by retention risk.',
  },
  {
    icon: MessageSquare,
    title: 'AI + SMS outreach',
    desc: 'Personalized retention messages composed and sent to donors in one click.',
  },
];

const features = [
  { title: 'Coordinator Overview', desc: 'KPIs, blood group charts, risk distribution at a glance.' },
  { title: 'Donor Registry', desc: 'Filter, paginate, onboard new donors, send retention SMS.' },
  { title: 'Blood Requests', desc: 'Post urgent needs and get prioritized donor lists instantly.' },
  { title: 'Patient Timeline', desc: 'Track transfusions, bridge pair health, and find backup donors.' },
  { title: 'AI Agent', desc: 'Ask questions in plain language about donors and patients.' },
];

export default function Landing() {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <TopNav variant="landing" />

      {/* Hero */}
      <section className="container-app py-16 lg:py-24">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
          <div>
            <p className="text-label-caps text-primary-container mb-4">AI for Good 2.0 · Team-069</p>
            <h1 className="text-display-hero text-text-heading mb-6">
              Predict donor churn.
              <br />
              <span className="text-primary-container">Save lives</span> before the crisis.
            </h1>
            <p className="text-body-lg text-text-body max-w-xl mb-8 leading-relaxed">
              RaktMitra is the coordinator platform for Blood Warriors — risk scoring, patient
              transfusion tracking, smart donor matching, and outreach for Thalassemia care.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link to="/dashboard" className="btn-urgent inline-flex items-center gap-2">
                Open dashboard
                <ArrowRight className="w-4 h-4" />
              </Link>
              <a href="#how-it-works" className="btn-outline">
                How it works
              </a>
            </div>
          </div>

          <div className="card-surface p-6 lg:p-8 border-l-4 border-l-primary-container">
            <p className="text-label-caps text-on-surface-variant mb-4">Platform at a glance</p>
            <div className="grid grid-cols-2 gap-4">
              {stats.map((s) => (
                <div key={s.label} className="bg-surface-low rounded-lg p-4">
                  <s.icon className="w-5 h-5 text-primary-container mb-2" strokeWidth={2} />
                  <p className="font-display font-bold text-2xl text-text-heading">{s.value}</p>
                  <p className="text-xs text-text-body mt-1">{s.label}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Impact */}
      <section id="impact" className="bg-surface-container py-16">
        <div className="container-app">
          <p className="text-label-caps text-primary-container mb-2">Impact</p>
          <h2 className="text-headline-lg text-text-heading mb-4">India is the Thalassemia capital of the world</h2>
          <p className="text-text-body max-w-2xl mb-10 leading-relaxed">
            Blood Warriors connects voluntary donors with patients who need 500–700 transfusions in a
            lifetime. RaktMitra helps coordinators reach at-risk donors before they quietly disappear.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            {[
              { n: '4%', label: 'carriers in India; most unaware' },
              { n: '1L+', label: 'patients officially recorded' },
              { n: '10–15K', label: 'newborns yearly needing care' },
            ].map((item) => (
              <div key={item.label} className="card-surface p-6 text-center">
                <p className="font-display font-extrabold text-4xl text-primary-container">{item.n}</p>
                <p className="text-sm text-text-body mt-2">{item.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Emergency preview */}
      <section className="container-app py-16">
        <p className="text-label-caps text-primary-container mb-2">Emergency coordination</p>
        <h2 className="text-headline-md text-text-heading mb-6">Blood requests, prioritized instantly</h2>
        <div className="card-surface p-6 border-l-4 border-l-danger max-w-2xl">
          <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
            <div>
              <span className="text-xs font-mono font-bold text-danger uppercase">Urgent</span>
              <p className="font-display font-bold text-lg text-text-heading mt-1">O Positive · 2 units</p>
            </div>
            <span className="px-3 py-1 rounded-full bg-error-container text-error text-xs font-bold">
              Open
            </span>
          </div>
          <p className="text-sm text-text-body">Hyderabad · Needed by 8 Jun 2026</p>
          <p className="text-xs font-mono text-mono-infra mt-3">
            → 10 eligible donors ranked by retention risk
          </p>
        </div>
      </section>

      {/* How it works */}
      <section id="how-it-works" className="bg-navy py-16 lg:py-20">
        <div className="container-app text-white">
          <p className="text-label-caps text-primary-fixed/90 mb-3 tracking-widest">
            How RaktMitra works
          </p>
          <h2 className="text-headline-lg text-white mb-12 max-w-2xl">
            Three steps to smarter coordination
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8">
            {steps.map((step, i) => (
              <div
                key={step.title}
                className="bg-surface rounded-xl p-6 lg:p-8 shadow-overlay border border-outline-variant/20 hover:-translate-y-0.5 transition-transform"
              >
                <div className="flex items-center justify-between mb-5">
                  <span className="font-mono text-sm font-bold text-primary-container">
                    0{i + 1}
                  </span>
                  <div className="w-11 h-11 rounded-lg bg-primary-fixed flex items-center justify-center">
                    <step.icon className="w-5 h-5 text-primary-container" strokeWidth={2} />
                  </div>
                </div>
                <h3 className="font-display font-bold text-lg text-text-heading mb-3">
                  {step.title}
                </h3>
                <p className="text-sm text-text-body leading-relaxed">{step.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="container-app py-16">
        <p className="text-label-caps text-primary-container mb-2">Platform features</p>
        <h2 className="text-headline-md text-text-heading mb-8">Built for coordinators</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          {features.map((f) => (
            <div key={f.title} className="card-surface p-6 hover:shadow-overlay transition-shadow">
              <h3 className="font-display font-bold text-text-heading mb-2">{f.title}</h3>
              <p className="text-sm text-text-body leading-relaxed">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Vision */}
      <section className="bg-primary-fixed/40 py-12 border-y border-outline-variant/30">
        <div className="container-app text-center max-w-3xl mx-auto">
          <p className="text-headline-md text-on-surface-variant italic leading-relaxed">
            "A country where all thalassemia fighters receive medical support — coordinators who
            predict churn save lives before the crisis."
          </p>
          <p className="text-label-caps text-on-surface-variant mt-4 opacity-70">Blood Warriors Vision</p>
        </div>
      </section>

      {/* Technology */}
      <section id="technology" className="container-app py-16">
        <p className="text-label-caps text-primary-container mb-2">Built for coordinators</p>
        <h2 className="text-headline-md text-text-heading mb-6">Everything in one place</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { title: 'Donor registry', desc: 'Filter, track, and onboard donors' },
            { title: 'Patient timeline', desc: 'Transfusion dates and bridge health' },
            { title: 'Blood requests', desc: 'Match and rank backup donors fast' },
            { title: 'SMS outreach', desc: 'Personalized messages in one click' },
          ].map((item) => (
            <div key={item.title} className="card-surface p-5">
              <h3 className="font-display font-bold text-text-heading text-sm mb-1">{item.title}</h3>
              <p className="text-xs text-text-body">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      <Footer />
    </div>
  );
}
