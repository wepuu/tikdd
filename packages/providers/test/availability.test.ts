import { expect,it,vi } from "vitest";
import { StaticRolloutSource } from "@tikdd/rollout-control";
import { ProviderRouter,TikCDProvider } from "../src/index";

it("previews only enabled routes without performing a resolution",async()=>{
  const provider = new TikCDProvider({enabled:true});
  const resolve=vi.spyOn(provider,"resolve");
  const router=new ProviderRouter([provider],{production:true,region:"nl",rolloutSource:new StaticRolloutSource(true)});
  expect(await router.availability("odnoklassniki")).toBe("planned");
  expect(await router.availability("tiktok")).toBe("available");
  expect(resolve).not.toHaveBeenCalled();
});

it("allows a natural half-open request without taking its lease",async()=>{
  const acquireProbe=vi.fn();
  const router=new ProviderRouter([new TikCDProvider({enabled:true})],{
    region:"nl",production:true,rolloutSource:new StaticRolloutSource(true),healthSource:{
      get:async()=>({state:"half-open" as const,successRate:0,latencyP95Ms:0,insufficientData:false,
        openUntil:null,calculatedAt:new Date().toISOString(),accessFrictionRate:null}),acquireProbe}});
  expect(await router.availability("tiktok")).toBe("unknown");
  expect(acquireProbe).not.toHaveBeenCalled();
});
