import { ArrowUpRight, AudioLines, ScanLine, Stethoscope } from 'lucide-react';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App, hasAccessLink } from './app';
import { ErrorBoundary } from './components/error-boundary';
import './styles.css';

const selectedNursing = new URLSearchParams(location.search).get('curso') === 'enfermagem';

const courses = [
  { title: 'Enfermagem', href: '?curso=enfermagem', color: 'nursing', Icon: Stethoscope },
  { title: 'Radiologia', href: './radiologia.html', color: 'radiology', Icon: ScanLine },
] as const;

function CourseSelection() {
  return <main className="course-selection">
    <header className="course-top">
      <span className="course-mark"><AudioLines size={22} aria-hidden="true" /></span>
      <span>Estágio Flow</span>
    </header>
    <div className="course-layout">
      <section className="course-intro">
        <p className="course-label">Portal de estágios</p>
        <h1>Escolha<br className="course-break" /> seu curso<span>.</span></h1>
        <p className="course-description">Acesse sua conta para acompanhar atividades, frequência e horas de estágio.</p>
        <div className="course-options">
          {courses.map(({ title, href, color, Icon }) => <a key={title} className={'course-card ' + color} href={href}>
            <span className="course-icon"><Icon size={23} aria-hidden="true" /></span>
            <strong>{title}</strong>
            <ArrowUpRight className="course-arrow" size={22} aria-hidden="true" />
          </a>)}
        </div>
      </section>
      <div className="course-photo" aria-hidden="true" />
    </div>
  </main>;
}

createRoot(document.getElementById('root')!).render(<StrictMode><ErrorBoundary>{selectedNursing || hasAccessLink ? <App /> : <CourseSelection />}</ErrorBoundary></StrictMode>);
