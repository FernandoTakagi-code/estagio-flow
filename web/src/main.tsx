import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App, hasAccessLink } from './app';
import { ErrorBoundary } from './components/error-boundary';
import './styles.css';

const selectedNursing = new URLSearchParams(location.search).get('curso') === 'enfermagem';

function CourseSelection() {
  return <main className="course-selection content-width">
    <p className="course-label">Estágio Flow</p>
    <h1>Qual é o seu curso?</h1>
    <p>Escolha o curso do seu cadastro para entrar.</p>
    <div className="course-options">
      <a href="?curso=enfermagem"><strong>Enfermagem</strong><span>Acessar o portal de estágio</span></a>
      <a href="./radiologia.html"><strong>Radiologia</strong><span>Acessar o portal de estágio</span></a>
    </div>
  </main>;
}

createRoot(document.getElementById('root')!).render(<StrictMode><ErrorBoundary>{selectedNursing || hasAccessLink ? <App /> : <CourseSelection />}</ErrorBoundary></StrictMode>);
