import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';

const profiles = [
  { name: 'Estudante', title: 'Minha ficha de estágio', description: 'Confira como ficaria o acompanhamento das suas atividades e das horas revisadas.' },
  { name: 'Supervisão', title: 'Revisão de atividades', description: 'Veja o grupo, a atividade enviada e os registros que ainda precisam de revisão.' },
  { name: 'Coordenação', title: 'Acompanhamento do grupo', description: 'Veja as horas aprovadas e as pendências da ficha em um só lugar.' },
] as const;

function RadiologyPreview() {
  const [profile, setProfile] = useState(2);
  const view = profiles[profile] ?? profiles[2];

  return <>
    <header className="hero">
      <div className="container">
        <p className="brand">Estágio Flow <span>Prévia com dados fictícios</span></p>
        <h1>Radiologia</h1>
        <p>Da atividade no campo à conferência das horas de estágio.</p>
      </div>
    </header>
    <main className="container workspace">
      <nav aria-label="Perfil da prévia">
        {profiles.map(({ name }, index) => <button key={name} type="button"
          aria-pressed={index === profile} onClick={() => setProfile(index)}>{name}</button>)}
      </nav>
      <section aria-labelledby="profile-title">
        <h2 id="profile-title">{view.title}</h2>
        <p className="muted">{view.description}</p>
        <article>
          <header className="card-header">
            <div><h3>Grupo de demonstração</h3><p className="muted">Estudante fictícia · Campo de estágio simulado</p></div>
            <span className="status">Ficha em andamento</span>
          </header>
          <dl>
            <div><dt>Horas aprovadas</dt><dd>12h</dd></div>
            <div><dt>Aguardando revisão</dt><dd>1 registro</dd></div>
          </dl>
          <details>
            <summary>Ver atividade aguardando revisão</summary>
            <p>Observação da rotina do setor e organização de materiais em ambiente simulado.</p>
          </details>
        </article>
      </section>
    </main>
  </>;
}

createRoot(document.getElementById('root')!).render(<RadiologyPreview />);
