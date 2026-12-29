import {useEffect,useState} from 'react';
import {LockKeyhole,ArrowLeft} from 'lucide-react';
import {Desk} from './Edition.jsx';

function request(action,body){
  return fetch('/api/edition/'+action,body?{
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)
  }:{cache:'no-store'});
}

export default function Admin(props){
  const [access,setAccess]=useState('checking');
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  useEffect(()=>{
    const controller=new AbortController();
    async function check(){
      try{
        const response=await request('session');
        if(!response.ok)throw Error();
        const {authenticated}=await response.json();
        if(!controller.signal.aborted)setAccess(authenticated?'open':'login');
      }catch{
        if(!controller.signal.aborted){setAccess('login');setError('No se pudo conectar con el servidor de redacción.')}
      }
    }
    const expired=()=>{setAccess('expired');setError('La sesión venció. Ingresá para continuar con el borrador.');window.scrollTo(0,0)};
    check();
    window.addEventListener('admin-expired',expired);
    return ()=>{controller.abort();window.removeEventListener('admin-expired',expired)};
  },[]);
  async function login(event){
    event.preventDefault();
    const data=Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);setError('');
    try{
      const response=await request('login',data);
      if(response.status===204)setAccess('open');
      else if(response.status===401)setError('Usuario o contraseña incorrectos.');
      else if(response.status===429)setError('Demasiados intentos. Volvé a probar en 15 minutos.');
      else throw Error();
    }catch{setError('No se pudo iniciar sesión. Revisá la conexión con el servidor.')}
    finally{setBusy(false)}
  }
  async function logout(){
    try{
      const response=await request('logout',{});
      if(response.status!==204)throw Error();
      setAccess('login');setError('');
    }catch{setError('No se pudo cerrar la sesión. Volvé a intentarlo.')}
  }
  if(access==='checking')return <main className="shell">Verificando sesión…</main>;
  return <>
    {access!=='login'&&<div hidden={access!=='open'}>
      {error&&<p role="alert">{error}</p>}
      <Desk {...props} logout={logout}/>
    </div>}
    {access!=='open'&&<main className="login shell">
      <a href="/"><ArrowLeft size={16}/> Volver al diario</a>
      <form onSubmit={login}>
        <LockKeyhole size={24}/>
        <h1>Redacción de AgroLegales</h1>
        <label>Usuario<input name="username" autoComplete="username" required autoFocus/></label>
        <label>Contraseña<input name="password" type="password" autoComplete="current-password" required/></label>
        {error&&<p role="alert">{error}</p>}
        <button className="button primary" disabled={busy}>{busy?'Ingresando…':'Iniciar sesión'}</button>
      </form>
    </main>}
  </>;
}
