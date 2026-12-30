import {ArrowUp, ArrowLeft} from 'lucide-react';

const owner = import.meta.env.VITE_PRIVACY_OWNER;
const address = import.meta.env.VITE_PRIVACY_ADDRESS;
const email = import.meta.env.VITE_PRIVACY_EMAIL;

export function Footer({categories,label,link}) {
  return <footer className="journal-footer">
    <div className="shell">
      <div className="footer-main">
        <div><a className="footer-brand" href={location.hostname.endsWith(".github.io")?"#inicio":"/"}>AgroLegales</a>
          <p>Actualidad del campo, las economías regionales y los mercados.</p>
        </div>
        <nav aria-label="Secciones al pie"><h2>Secciones</h2>
          {categories.map(name=><a key={name} href={link(name)}>{label(name)}</a>)}
        </nav>
        <nav aria-label="Información del sitio"><h2>El diario</h2>
          <a href={location.hostname.endsWith(".github.io")?"#privacidad":"/privacidad"}>Política de privacidad</a>

          {email&&<a href={'mailto:'+email}>Contacto</a>}
        </nav>
      </div>
      <div className="footer-end">
        <span>© {new Date().getFullYear()} AgroLegales · Argentina</span>
        <button onClick={()=>window.scrollTo({top:0})}>Volver arriba <ArrowUp size={15}/></button>
      </div>
    </div>
  </footer>;
}

export function Privacy(){
  return <main className="privacy shell">
    <a href={location.hostname.endsWith(".github.io")?"#inicio":"/"}><ArrowLeft size={16}/> Volver a la portada</a>
    <h1>Política de privacidad</h1>
    <p>Última actualización · 29 de diciembre de 2026</p>
    {(!owner||!address||!email)&&<p className="pending-policy">Borrador. Faltan datos de identificación o contacto del responsable.</p>}
    <h2>Quién administra el sitio</h2>
    <p>AgroLegales es un diario digital de actualidad agropecuaria. Podés leer las noticias sin registrarte.</p>
    {owner&&<p>Responsable · {owner}</p>}
    {address&&<p>Domicilio · {address}</p>}
    {email&&<p>Para consultas y solicitudes sobre tus datos, escribí a <a href={'mailto:'+email}>{email}</a>.</p>}
    <h2>Navegación y búsquedas</h2>
    <p>Cuando visitás el diario, el servidor recibe la dirección IP y datos técnicos de la solicitud para entregar las páginas y proteger el servicio. La búsqueda de noticias se realiza en tu navegador. No usamos cookies de publicidad ni herramientas de seguimiento de audiencia en esta versión.</p>
    <h2>Ubicación y pronóstico</h2>
    <p>El tablero pide permiso al navegador para consultar tu ubicación. Si aceptás, redondeamos las coordenadas a dos decimales y las enviamos a Open-Meteo para obtener el pronóstico. No las guardamos en la base del diario. Podés retirar el permiso en la configuración del navegador, elegir otra localidad o seguir leyendo sin compartir tu ubicación.</p>
    <p>Las consultas de clima envían al proveedor las coordenadas del lugar elegido o predeterminado. La búsqueda mundial envía el texto que escribís a partir de dos caracteres. Si filtrás por provincia, los nombres se buscan localmente. El proveedor también recibe tu IP y puede procesar datos fuera de Argentina. Consultá las <a href="https://open-meteo.com/en/terms" rel="noreferrer">condiciones de privacidad de Open-Meteo</a>.</p>
    <h2>Redacción y conservación</h2>
    <p>Al iniciar sesión en redacción se instala una cookie necesaria para reconocer la sesión durante un máximo de ocho horas. Podés cerrarla antes desde el panel. El servidor limita temporalmente los intentos de acceso por dirección IP. Las publicaciones, las firmas y las fotos se conservan en la base editorial hasta que se modifican o eliminan.</p>
    <p>Al adjuntar un JSON, el navegador lee el archivo para completar el formulario. Publicar envía los campos de la noticia y la foto adjunta al servidor. Si usás un asistente de IA externo, revisá sus condiciones antes de compartir datos personales.</p>
    <h2>Tus derechos</h2>
    <p>La <a href="https://www.argentina.gob.ar/normativa/nacional/ley-25326-64790/actualizacion">Ley 25.326</a> reconoce derechos de acceso, rectificación, actualización y supresión de datos personales. El acceso puede ejercerse gratuitamente cada seis meses, o antes si acreditás un interés legítimo. El plazo de respuesta para el acceso es de diez días corridos. Para rectificación, actualización o supresión, cuando corresponda, es de cinco días hábiles.</p>
    <p>La Agencia de Acceso a la Información Pública es el organismo de control. Podés <a href="https://www.argentina.gob.ar/aaip/datospersonales/derechos">consultar cómo ejercer tus derechos y presentar una denuncia ante la AAIP</a>.</p>
    <h2>Cambios en esta política</h2>
    <p>Publicaremos las modificaciones en esta página con la fecha de actualización.</p>
  </main>;
}
