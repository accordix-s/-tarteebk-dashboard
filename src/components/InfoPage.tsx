import Shell from './Shell';
export default function InfoPage({title,body}:{title:string,body:string[]}){
 return (
  <Shell title={title}>
   <div className="bg-white rounded-[28px] shadow p-8 space-y-4">
    <img src="/branding/logo.png" alt="TARTEEBK" className="h-28 object-contain"/>
    {body.map((b,i)=><p key={i} className="text-lg leading-9">{b}</p>)}
   </div>
  </Shell>
 );
}
