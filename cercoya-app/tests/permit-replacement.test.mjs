import test from "node:test";
import assert from "node:assert/strict";
import { POST } from "../app/api/admin/driver-verification/route.ts";

test("controlled replacement requires admin, a current permit version and reason", async () => {
  const prior = globalThis.fetch;
  const env = {...process.env};
  const admin = "77777777-7777-4777-8777-777777777777";
  const vehicle = "44444444-4444-4444-8444-444444444444";
  const permit = "33333333-3333-4333-8333-333333333333";
  const when = "2026-12-17T12:00:00Z";
  const body = {action:"begin_permit_replacement",vehicle_id:vehicle,authorization_id:permit,authorization_updated_at:when,replacement_reference:"T-456",notes:"New licence renewal"};
  let calls = 0, conflict = false;
  const request = (data, token="admin") => new Request("https://taxiya.test/api/admin/driver-verification",{method:"POST",headers:{authorization:"Bearer "+token,"content-type":"application/json"},body:JSON.stringify(data)});
  try {
    Object.assign(process.env,{NEXT_PUBLIC_SUPABASE_URL:"https://supabase.test",NEXT_PUBLIC_SUPABASE_ANON_KEY:"anon_test",SUPABASE_SERVICE_ROLE_KEY:"service_test",TAXIYA_ADMIN_EMAILS:"admin@taxiya.test"});
    globalThis.fetch = async (input, init={}) => {
      const url = String(input);
      if (url.endsWith("/auth/v1/user")) return Response.json({id:admin,email:init.headers.Authorization==="Bearer admin"?"admin@taxiya.test":"user@taxiya.test",email_confirmed_at:when});
      if (url.endsWith("/rest/v1/rpc/begin_vehicle_permit_replacement")) {
        calls++;
        assert.equal(init.headers.Authorization,"Bearer service_test");
        assert.deepEqual(JSON.parse(init.body),{p_vehicle_id:vehicle,p_authorization_id:permit,p_expected_updated_at:when,p_declared_reference:"T-456",p_reason:"New licence renewal",p_admin_id:admin});
        return conflict ? Response.json({code:"P0001",message:"ACTIVE_TRIP"},{status:400}) : Response.json("55555555-5555-4555-8555-555555555555");
      }
      throw new Error("Unexpected request "+url);
    };
    assert.equal((await POST(request(body,"user"))).status,403);
    assert.equal((await POST(request({...body,notes:""}))).status,400);
    assert.equal(calls,0);
    conflict=true;
    assert.equal((await POST(request(body))).status,409);
    conflict=false;
    const response=await POST(request(body));
    assert.equal(response.status,200);
    assert.deepEqual(await response.json(),{replacement_started:true,verification_status:"pending"});
    assert.equal(calls,2);
  } finally {
    globalThis.fetch=prior;
    for (const key of Object.keys(process.env)) if (!(key in env)) delete process.env[key];
    Object.assign(process.env,env);
  }
});
