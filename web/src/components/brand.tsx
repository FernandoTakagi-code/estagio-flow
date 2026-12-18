import { isRadiology } from '../lib/course';

export function Brand() {
  const name = isRadiology ? 'Radiologia' : import.meta.env.VITE_INSTITUTION_NAME || 'Portal de Estágios';
  const logo = isRadiology ? undefined : import.meta.env.VITE_INSTITUTION_LOGO as string | undefined;
  return <div className="brand">{logo ? <img src={logo} alt={name} /> : <span className="brand-wordmark">{name}</span>}<span className="brand-divider" /><span className="product-name">Estágio Flow</span></div>;
}
