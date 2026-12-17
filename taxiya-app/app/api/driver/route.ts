import { NextResponse } from "next/server";
import { cookies } from "next/headers";

const options = { httpOnly:true, secure:process.env.NODE_ENV === "production", sameSite:"lax" as const, path:"/" };
function config() {
  const url=process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/,""), key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return url&&key?{url,key}:null;
}
function sameOrigin(request:Request) {
  const origin=request.headers.get("origin");
  try { return !!origin && new URL(origin).origin===new URL(request.url).origin; } catch { return false; }
}
async function auth() {
  const cfg=config(); if(!cfg) return null;
  const jar=await cookies(); let token=jar.get("taxiya_access")?.value||""; const refresh=jar.get("taxiya_refresh")?.value||"";
  let response=token?await fetch(cfg.url+"/auth/v1/user",{headers:{apikey:cfg.key,Authorization:"Bearer "+token},cache:"no-store"}):null;
  if(!response?.ok&&refresh) {
    const renewed=await fetch(cfg.url+"/auth/v1/token?grant_type=refresh_token",{method:"POST",headers:{"Content-Type":"application/json",apikey:cfg.key},body:JSON.stringify({refresh_token:refresh}),cache:"no-store"});
    const data=await renewed.json().catch(()=>null) as {access_token?:string;refresh_token?:string;expires_in?:number}|null;
    if(renewed.ok&&data?.access_token&&data.refresh_token) {
      token=data.access_token; jar.set("taxiya_access",token,{...options,maxAge:Math.min(data.expires_in||3600,3600)});
      jar.set("taxiya_refresh",data.refresh_token,{...options,maxAge:2592000});
      response=await fetch(cfg.url+"/auth/v1/user",{headers:{apikey:cfg.key,Authorization:"Bearer "+token},cache:"no-store"});
    }
  }
  if(!response?.ok||!token) return null;
  const user=await response.json().catch(()=>null) as {id?:string}|null;
  if(!user?.id) return null;
  const profileResponse=await fetch(cfg.url+"/rest/v1/profiles?select=role&id=eq."+encodeURIComponent(user.id)+"&limit=1",{headers:{apikey:cfg.key,Authorization:"Bearer "+token},cache:"no-store"});
  const profiles=await profileResponse.json().catch(()=>[]);
  if(!profileResponse.ok||!Array.isArray(profiles)||profiles[0]?.role!=="driver") return null;
  return {...cfg,token,userId:user.id};
}
const fail=(message:string,status:number)=>NextResponse.json({error:message},{status});
const rpcNames=new Set(["set_vehicle_availability","accept_trip_request","decline_trip_offer","update_driver_trip_status","complete_driver_trip","update_my_vehicle_location","update_driver_trip_location"]);
export async function GET() {
  const client=await auth(); if(!client) return fail("Driver authentication required.",401);
  const headers={apikey:client.key,Authorization:"Bearer "+client.token};
  const requests=await Promise.all([
    fetch(client.url+"/rest/v1/vehicles?select=id,service_type,make,model,plate_number,permit_reference,verification_status,is_available,is_online,service_province&driver_id=eq."+encodeURIComponent(client.userId)+"&order=created_at.desc",{headers,cache:"no-store"}),
    fetch(client.url+"/rest/v1/trips?select=id,service_type,pickup_address,destination_address,status,requested_at&assigned_driver_id=eq."+encodeURIComponent(client.userId)+"&status=in.(accepted,driver_arriving,in_progress)&order=requested_at.asc",{headers,cache:"no-store"}),
    fetch(client.url+"/rest/v1/rpc/get_my_trip_offers",{method:"POST",headers:{...headers,"Content-Type":"application/json"},body:"{}",cache:"no-store"}),
    fetch(client.url+"/rest/v1/trip_ratings?select=stars&driver_id=eq."+encodeURIComponent(client.userId),{headers,cache:"no-store"}),
  ]);
  if(requests.some(r=>!r.ok)) return fail("Could not load driver data.",502);
  const [vehicles,trips,offers,ratings]=await Promise.all(requests.map(r=>r.json()));
  return NextResponse.json({vehicles,trips,offers,ratings});
}
export async function POST(request:Request) {
  if(!sameOrigin(request)) return fail("Invalid request origin.",403);
  const client=await auth(); if(!client) return fail("Driver authentication required.",401);
  const body=await request.json().catch(()=>null) as {action?:string;args?:Record<string,unknown>}|null;
  const action=body?.action||""; const args=body?.args||{};
  if(!rpcNames.has(action)) return fail("Unsupported driver action.",400);
  const allowed:Record<string,string[]> = {
    set_vehicle_availability:["p_vehicle_id","p_is_available"],
    accept_trip_request:["p_trip_id","p_vehicle_id"],
    decline_trip_offer:["p_offer_id"],
    update_driver_trip_status:["p_trip_id","p_new_status"],
    complete_driver_trip:["p_trip_id"],
    update_my_vehicle_location:["p_vehicle_id","p_latitude","p_longitude"],
    update_driver_trip_location:["p_trip_id","p_latitude","p_longitude"],
  };
  if(Object.keys(args).some(key=>!allowed[action].includes(key))||allowed[action].some(key=>!(key in args))) return fail("Invalid action parameters.",400);
  for(const key of ["p_latitude","p_longitude"]) if(key in args && (typeof args[key]!=="number"||!Number.isFinite(args[key] as number)||(key==="p_latitude"?Math.abs(args[key] as number)>90:Math.abs(args[key] as number)>180))) return fail("Invalid location coordinates.",400);
  const response=await fetch(client.url+"/rest/v1/rpc/"+action,{method:"POST",headers:{apikey:client.key,Authorization:"Bearer "+client.token,"Content-Type":"application/json"},body:JSON.stringify(args),cache:"no-store"});
  const result=await response.json().catch(()=>null);
  if(!response.ok) return NextResponse.json({error:typeof result?.message==="string"?result.message:"Driver action failed."},{status:response.status});
  return NextResponse.json({result});
}
