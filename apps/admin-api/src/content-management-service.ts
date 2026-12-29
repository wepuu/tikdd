import { createHash, createHmac, randomBytes } from "node:crypto";
import {
  AdminContentManagementViewSchema,
  AdminContentPublicationViewSchema,
  AdminContentPublishCommandSchema,
  AdminContentRollbackCommandSchema,
  AdminContentRetryPropagationCommandSchema,
  AdminContentRebuildSnapshotCommandSchema,
  AdminContentInvalidateCacheCommandSchema,
  AdminStarterContentPreviewSchema,
  AdminStarterContentBootstrapCommandSchema,
  AdminStarterContentBootstrapResultSchema,
  AdminMutationReceiptSchema,
  AdminSettingsRecoveryViewSchema,
  AdminSeoTechnicalViewSchema,
  deriveSeoTechnicalView,
  PublishedContentSnapshotSchema,
  AdminLocaleDiscardCommandSchema,
  AdminLocaleDraftCommandSchema,
  AdminPageDiscardCommandSchema,
  AdminPageDraftCommandSchema,
  AdminSharedContentDraftCommandSchema,
  validateLocaleRegistry,
  type AdminContentManagementView,
  type AdminLocaleRevision,
  type AdminPageDefinition
  ,type AdminRuntime
  ,starterPageRecords
  ,starterSharedRecords
  ,STARTER_LOCALES
  ,STARTER_LOCALE_DEFINITIONS
  ,type AdminPageRevision
  ,type AdminSharedContent
  ,type StarterPageRecord
} from "@tikdd/admin-contracts";
import { AdminContentManagementRepository, AdminContentPublicationRepository } from "@tikdd/persistence";
import type { PlatformDefinition } from "@tikdd/platform";

export interface AdminContentManagementServiceOptions {
  commandSecret:string;
  platforms:readonly PlatformDefinition[];
  writes:AdminContentManagementRepository;
  publication:AdminContentPublicationRepository;
  deployment:string;
  revalidator?:(paths:readonly string[],snapshotId:string)=>Promise<boolean>;
  seoEligibility?:()=>Promise<readonly string[]>;
  now?:()=>Date;
  runtime?:()=>Promise<AdminRuntime>;
  settings?:{
    edge:{cloudflareConfigured:boolean;nginxConfigured:boolean};
    secretPresence:{originProof:boolean;csrfSigning:boolean;commandSigning:boolean;webRevalidation:boolean};
  };
}

export class AdminContentBoundaryError extends Error { constructor(message:string){super(message);this.name="AdminContentBoundaryError";} }

function samePageContent(current:AdminPageRevision,starter:StarterPageRecord):boolean{
  return current.pageType===starter.pageType&&current.platform===starter.platform&&JSON.stringify(current.content)===JSON.stringify(starter.content)&&JSON.stringify(current.seo)===JSON.stringify(starter.seo);
}

function sameSharedContent(current:AdminSharedContent,starter:AdminSharedContent):boolean{
  const {siteIntegrations:_currentIntegrations,...currentLocalized}=current;
  const {siteIntegrations:_starterIntegrations,...starterLocalized}=starter;
  return JSON.stringify(currentLocalized)===JSON.stringify(starterLocalized);
}

export class AdminContentManagementService {
  private snapshotPage(page: AdminPageRevision) {
    const {pageId, locale, pageType, platform, content, seo} = page;
    // Preserve the archived revision. Only carry forward the flags Web can honor.
    // New drafts and ready revisions still go through all publication blockers.
    const legacy = page.state === "published" && pageType === "platform" &&
      this.options.platforms.some(item => item.id === platform && item.status !== "stable");
    return {pageId, locale, pageType, platform, content,
      seo: legacy ? {...seo, indexable: false, includeInSitemap: false} : seo};
  }

  private readonly now:()=>Date;
  constructor(private readonly options:AdminContentManagementServiceOptions){if(options.commandSecret.length<32)throw new Error("Admin command secret is invalid.");this.now=options.now??(()=>new Date());}
  private identity(idempotencyKey:string,command:unknown,actorSubject:string){const acceptedAt=this.now();return{commandId:`cmd_${randomBytes(16).toString("hex")}`,idempotencyDigest:createHmac("sha256",this.options.commandSecret).update(`idem\0${idempotencyKey}`).digest(),commandDigest:createHash("sha256").update(JSON.stringify(command)).digest(),actorSubject,expiresAt:new Date(acceptedAt.getTime()+86_400_000)};}
  private definitions():AdminPageDefinition[]{return[
    {pageId:"page_home",pageType:"homepage",platform:null,label:"Homepage",required:true,templateVersion:1},
    {pageId:"page_faq",pageType:"faq",platform:null,label:"FAQ",required:true,templateVersion:1},
    {pageId:"page_help",pageType:"guide",platform:null,label:"Help guide",required:true,templateVersion:1},
    {pageId:"page_platforms",pageType:"guide",platform:null,label:"Supported platforms",required:true,templateVersion:1},
    {pageId:"page_privacy",pageType:"legal",platform:null,label:"Privacy",required:true,templateVersion:1},
    {pageId:"page_terms",pageType:"legal",platform:null,label:"Terms",required:true,templateVersion:1},
    ...this.options.platforms.map(platform=>({pageId:`page_${platform.id.replaceAll("-","_")}`,pageType:"platform" as const,platform:platform.id,label:platform.displayName,required:platform.status==="stable",templateVersion:1}))
  ];}
  async getView():Promise<AdminContentManagementView>{const [states,pages,sharedContent]=await Promise.all([this.options.writes.listLocaleStates(),this.options.writes.listAllPages(),this.options.writes.listSharedContent()]);const locales=[...states.entries()].map(([tag,state])=>{const effective=state.draft??state.published;if(!effective)throw new AdminContentBoundaryError(`Locale ${tag} has no effective revision.`);return{locale:tag,headRevision:state.headRevision,published:state.published,draft:state.draft,effective};});validateLocaleRegistry(locales.map(({effective})=>effective));const definitions=this.definitions();const enabled=locales.filter(({effective})=>effective.enabled&&!(["archived"].includes(effective.state)));const coverage=[];for(const definition of definitions){for(const item of enabled){const exact=pages.find(page=>page.pageId===definition.pageId&&page.locale===item.locale);if(exact){coverage.push({pageId:definition.pageId,locale:item.locale,status:exact.state,revision:exact.revision,fallbackLocale:null,fallbackRevision:null});continue;}let fallback=item.effective.fallbackLocale;let fallbackPage;const visited=new Set<string>();while(fallback&&!visited.has(fallback)){visited.add(fallback);fallbackPage=pages.find(page=>page.pageId===definition.pageId&&page.locale===fallback&&page.state==="published");if(fallbackPage)break;fallback=locales.find(candidate=>candidate.locale===fallback)?.effective.fallbackLocale??null;}coverage.push({pageId:definition.pageId,locale:item.locale,status:fallbackPage?"fallback":"missing",revision:null,fallbackLocale:fallbackPage?.locale??null,fallbackRevision:fallbackPage?.revision??null});}}
    const required=new Set(definitions.filter(({required})=>required).map(({pageId})=>pageId));const requiredCoverage=coverage.filter(({pageId})=>required.has(pageId));return AdminContentManagementViewSchema.parse({schemaVersion:"1",generatedAt:this.now().toISOString(),locales,definitions,pages,sharedContent,coverage,readiness:{enabledLocaleCount:enabled.length,requiredPageCount:required.size,readyCellCount:requiredCoverage.filter(({status})=>["ready","published"].includes(status)).length,missingCellCount:requiredCoverage.filter(({status})=>status==="missing").length,fallbackCellCount:requiredCoverage.filter(({status})=>status==="fallback").length}});}
  async saveLocale(raw:unknown,actor:string){const command=AdminLocaleDraftCommandSchema.parse(raw);const view=await this.getView();const existing=view.locales.find(({locale})=>locale===command.locale);if(existing?.published?.isDefault&&(!command.isDefault||!command.enabled))throw new AdminContentBoundaryError("The published default locale cannot be disabled or demoted.");const revisions:AdminLocaleRevision[]=view.locales.filter(({locale})=>locale!==command.locale).map(({effective})=>effective);revisions.push(AdminLocaleRevisionSchemaCompat(command,actor,this.now().toISOString()));validateLocaleRegistry(revisions);return this.options.writes.saveLocaleDraft(command,this.identity(command.idempotencyKey,command,actor));}
  async discardLocale(raw:unknown,actor:string){const command=AdminLocaleDiscardCommandSchema.parse(raw);return this.options.writes.discardLocale(command,this.identity(command.idempotencyKey,command,actor));}
  async savePage(raw:unknown,actor:string){const command=AdminPageDraftCommandSchema.parse(raw);const definition=this.definitions().find(({pageId})=>pageId===command.pageId);if(!definition||definition.pageType!==command.pageType||definition.platform!==command.platform)throw new AdminContentBoundaryError("The page does not match a code-owned definition.");const view=await this.getView();if(!view.locales.some(({locale})=>locale===command.locale))throw new AdminContentBoundaryError("The page locale is not registered.");return this.options.writes.savePageDraft(command,this.identity(command.idempotencyKey,command,actor));}
  async discardPage(raw:unknown,actor:string){const command=AdminPageDiscardCommandSchema.parse(raw);return this.options.writes.discardPage(command,this.identity(command.idempotencyKey,command,actor));}
  async saveShared(raw:unknown,actor:string){const command=AdminSharedContentDraftCommandSchema.parse(raw);const view=await this.getView();if(!view.locales.some(({locale})=>locale===command.locale))throw new AdminContentBoundaryError("The shared-content locale is not registered.");return this.options.writes.saveSharedDraft(command,this.identity(command.idempotencyKey,command,actor));}
  async getStarterPreview(){
    const [view,latest]=await Promise.all([this.getView(),this.options.publication.getLatest(this.options.deployment)]);
    const definitions=new Set(this.definitions().map(({pageId,pageType,platform})=>`${pageId}:${pageType}:${platform??""}`));
    const records=starterPageRecords();
    const missingLocales=STARTER_LOCALES.filter((locale)=>!view.locales.some((item)=>item.locale===locale));
    const conflicts:string[]=[];let unsupportedPageDefinition=false;
    let existingPageCount=0;let readyPageCount=0;let pendingPageCount=0;
    for(const record of records){
      if(!definitions.has(`${record.pageId}:${record.pageType}:${record.platform??""}`)){conflicts.push(`${record.pageId}/${record.locale}`);unsupportedPageDefinition=true;continue;}
      const current=view.pages.find((page)=>page.pageId===record.pageId&&page.locale===record.locale);
      if(!current)continue;
      existingPageCount++;
      if(!samePageContent(current,record))conflicts.push(`${record.pageId}/${record.locale}`);
      else if(current.state==="ready"||current.state==="published")readyPageCount++;
      else pendingPageCount++;
    }
    let existingSharedCount=0;let readySharedCount=0;let pendingSharedCount=0;
    for(const record of starterSharedRecords()){
      const current=view.sharedContent.find((item)=>item.locale===record.locale);
      if(!current)continue;
      existingSharedCount++;
      if(!sameSharedContent(current.content,record.content))conflicts.push(`shared/${record.locale}`);
      else if(current.state==="ready"||current.state==="published")readySharedCount++;
      else pendingSharedCount++;
    }
    const uniqueConflicts=[...new Set(conflicts)].sort().slice(0,100);
    const blockReason=unsupportedPageDefinition?"unsupported_page_definition":null;
    const eligible=!unsupportedPageDefinition;
    const complete=readyPageCount===records.length&&readySharedCount===starterSharedRecords().length;
    const anyExisting=existingPageCount>0||existingSharedCount>0;
    const state=!eligible?"blocked":complete?"ready":anyExisting||latest?"partial":"empty";
    return AdminStarterContentPreviewSchema.parse({schemaVersion:"1",generatedAt:this.now().toISOString(),state,eligible,expectedPageCount:records.length,expectedSharedCount:starterSharedRecords().length,existingPageCount,existingSharedCount,readyPageCount,readySharedCount,pendingPageCount,pendingSharedCount,missingLocales,conflicts:uniqueConflicts,blockReason});
  }
  async bootstrapStarterContent(raw:unknown,actor:string){
    const command=AdminStarterContentBootstrapCommandSchema.parse(raw);
    const before=await this.getStarterPreview();
    if(!before.eligible)throw new AdminContentBoundaryError("Starter content can only be created before the first published snapshot and without content conflicts.");
    const view=await this.getView();
    const receipts=[];
    let createdPageCount=0;let createdSharedCount=0;let index=0;
    for(const locale of STARTER_LOCALES){
      if(view.locales.some((item)=>item.locale===locale))continue;
      const definition=STARTER_LOCALE_DEFINITIONS[locale];
      const commandValue=AdminLocaleDraftCommandSchema.parse({locale,displayName:definition.displayName,direction:definition.direction,fallbackLocale:definition.fallbackLocale,enabled:true,isDefault:definition.isDefault,state:"ready",expectedRevision:null,reason:command.reason,confirmation:locale,idempotencyKey:`${command.idempotencyKey}_l${index++}`});
      receipts.push(AdminMutationReceiptSchema.parse(await this.options.writes.saveLocaleDraft(commandValue,this.identity(commandValue.idempotencyKey,commandValue,actor))));
    }
    for(const record of starterPageRecords()){
      const current=view.pages.find((page)=>page.pageId===record.pageId&&page.locale===record.locale);
      if(current&&samePageContent(current,record)&&(current.state==="ready"||current.state==="published"))continue;
      const commandValue=AdminPageDraftCommandSchema.parse({pageId:record.pageId,locale:record.locale,pageType:record.pageType,platform:record.platform,state:"ready",content:record.content,seo:record.seo,expectedRevision:current?.revision??null,reason:command.reason,confirmation:`${record.pageId}/${record.locale}`,idempotencyKey:`${command.idempotencyKey}_p${index++}`});
      const receipt=AdminMutationReceiptSchema.parse(await this.options.writes.savePageDraft(commandValue,this.identity(commandValue.idempotencyKey,commandValue,actor)));
      receipts.push(receipt);createdPageCount++;
    }
    for(const record of starterSharedRecords()){
      const current=view.sharedContent.find((item)=>item.locale===record.locale);
      if(current&&sameSharedContent(current.content,record.content)&&(current.state==="ready"||current.state==="published"))continue;
      const siteIntegrations=current?.content.siteIntegrations??record.content.siteIntegrations;
      const commandValue=AdminSharedContentDraftCommandSchema.parse({locale:record.locale,state:"ready",content:{...record.content,siteIntegrations},expectedRevision:current?.revision??null,reason:command.reason,confirmation:record.locale,idempotencyKey:`${command.idempotencyKey}_s${index++}`});
      const receipt=AdminMutationReceiptSchema.parse(await this.options.writes.saveSharedDraft(commandValue,this.identity(commandValue.idempotencyKey,commandValue,actor)));
      receipts.push(receipt);createdSharedCount++;
    }
    const preview=await this.getStarterPreview();
    return AdminStarterContentBootstrapResultSchema.parse({schemaVersion:"1",preview,createdPageCount,createdSharedCount,receipts});
  }
  async getSeoTechnicalView(){const [view,active,eligiblePlatforms]=await Promise.all([this.getView(),this.options.publication.getActive(this.options.deployment),this.options.seoEligibility?.()??Promise.resolve([])]);if(view.pages.length===0)return AdminSeoTechnicalViewSchema.parse({schemaVersion:"1",generatedAt:this.now().toISOString(),privateRoutePrefixes:["/admin","/api","/tasks","/results","/delivery","/internal","/tickets","/candidates","/objects"],passports:[],sitemapPaths:[],blockerCount:0});const locales=view.locales.map(({effective})=>effective).filter(item=>item.enabled).map(item=>({locale:item.locale,displayName:item.displayName,direction:item.direction,fallbackLocale:item.fallbackLocale,isDefault:item.isDefault}));const pages=view.pages.filter(page=>["draft","ready","published"].includes(page.state)).map(page=>this.snapshotPage(page));const candidate={schemaVersion:"1",snapshotId:`snap_${"0".repeat(32)}`,deployment:this.options.deployment,revision:1,previousSnapshotId:null,contentHash:"0".repeat(64),locales,pages,sharedContent:[],siteIntegrations:{googleAnalyticsMeasurementId:null,googleAdsensePublisherId:null},generatedAt:this.now().toISOString()} as Parameters<typeof deriveSeoTechnicalView>[0]["snapshot"];return deriveSeoTechnicalView({snapshot:candidate,activeSnapshot:active?PublishedContentSnapshotSchema.parse(active.payload):null,eligiblePlatforms,generatedAt:this.now().toISOString()});}
  async getPublicationView(){const [view,active,recent]=await Promise.all([this.getView(),this.options.publication.getActive(this.options.deployment),this.options.publication.listRecent(this.options.deployment)]);const latest=recent[0]??null;const required=new Set(view.definitions.filter(({required})=>required).map(({pageId})=>pageId));const enabled=view.locales.filter(({effective})=>effective.enabled);const readyPages=view.pages.filter(page=>page.state==="ready");const blockers: string[]=[];const defaultLocale=enabled.find(({effective})=>effective.isDefault);if(!defaultLocale||defaultLocale.effective.state!=="ready"&&defaultLocale.effective.state!=="published")blockers.push("default_locale_not_ready");if(!readyPages.some(page=>page.pageId==="page_home"&&page.locale===defaultLocale?.locale)&&!view.pages.some(page=>page.pageId==="page_home"&&page.locale===defaultLocale?.locale&&page.state==="published"))blockers.push("default_homepage_not_ready");if(enabled.some(({effective})=>!["ready","published"].includes(effective.state)))blockers.push("locale_not_ready");if(view.coverage.some(cell=>required.has(cell.pageId)&&!["ready","published"].includes(cell.status)))blockers.push("required_page_missing");if(enabled.some(item=>!view.sharedContent.some(shared=>shared.locale===item.locale&&["ready","published"].includes(shared.state))))blockers.push("shared_content_missing");if(latest?.propagation_state==="propagating")blockers.push("publication_in_progress");const current=active?PublishedContentSnapshotSchema.parse(active.payload):null;const paths=[...new Set(readyPages.map(page=>`/${page.locale}${page.seo.localPath==="/"?"":page.seo.localPath}`))].sort();const diff=[...readyPages.map(page=>({scope:"page" as const,targetId:`${page.pageId}/${page.locale}`,change:current?.pages.some(item=>item.pageId===page.pageId&&item.locale===page.locale)?"changed" as const:"added" as const,beforeRevision:null,afterRevision:page.revision,affectedPaths:[`/${page.locale}${page.seo.localPath==="/"?"":page.seo.localPath}`]})),...view.locales.filter(({draft})=>draft?.state==="ready").map(item=>({scope:"locale" as const,targetId:item.locale,change:item.published?"changed" as const:"added" as const,beforeRevision:item.published?.revision??null,afterRevision:item.draft?.revision??null,affectedPaths:paths.filter(path=>path.startsWith(`/${item.locale}`))})),...view.sharedContent.filter(item=>item.state==="ready").map(item=>({scope:"shared" as const,targetId:item.locale,change:current?.sharedContent.some(shared=>shared.locale===item.locale)?"changed" as const:"added" as const,beforeRevision:null,afterRevision:item.revision,affectedPaths:paths.filter(path=>path.startsWith(`/${item.locale}`))}))];return AdminContentPublicationViewSchema.parse({schemaVersion:"1",deployment:this.options.deployment,currentRevision:latest?Number(latest.revision):null,activeSnapshotId:active?.snapshot_id??null,pendingSnapshotId:latest&&latest.propagation_state!=="propagated"?latest.snapshot_id:null,propagationState:latest?latest.propagation_state==="propagation_failed"?"propagation_failed":latest.propagation_state==="propagating"?"propagating":"propagated":"idle",draftCount:view.pages.filter(page=>["draft","ready"].includes(page.state)).length+view.locales.filter(({draft})=>draft).length,readyPageCount:readyPages.length,blockers:[...new Set(blockers)],affectedPaths:paths,diff,rollbackCandidates:recent.filter(row=>row.propagation_state==="propagated").map(row=>({revision:Number(row.revision),snapshotId:row.snapshot_id,generatedAt:row.created_at.toISOString()}))});}
  async publish(raw:unknown,actor:string){
    const command=AdminContentPublishCommandSchema.parse(raw);if(command.deployment!==this.options.deployment)throw new AdminContentBoundaryError("The publication deployment is outside this Admin instance.");
    const publication=await this.getPublicationView();if(publication.blockers.length)throw new AdminContentBoundaryError("The complete snapshot is not ready for publication.");
    const view=await this.getView();const active=await this.options.publication.getActive(command.deployment);const next=(publication.currentRevision??0)+1;
    const locales=view.locales.map(({draft,published})=>draft?.state==="ready"?draft:published).filter((item):item is NonNullable<typeof item>=>Boolean(item?.enabled)).map(item=>({locale:item.locale,displayName:item.displayName,direction:item.direction,fallbackLocale:item.fallbackLocale,isDefault:item.isDefault}));
    const pages=view.pages.filter(page=>page.state==="ready"||page.state==="published").map(page=>this.snapshotPage(page));
     const defaultShared=view.sharedContent.find(item=>item.locale===locales.find(item=>item.isDefault)?.locale);
     const siteIntegrations=defaultShared?.content.siteIntegrations??{googleAnalyticsMeasurementId:null,googleAdsensePublisherId:null};
     const sharedContent=view.sharedContent.filter(item=>item.state==="ready"||item.state==="published").map(item=>{const {siteIntegrations:_siteIntegrations,...localizedContent}=item.content;return{locale:item.locale,...localizedContent};});const content={locales,pages,sharedContent,siteIntegrations};const contentHash=createHash("sha256").update(JSON.stringify(content)).digest("hex");const snapshotId=`snap_${createHash("md5").update(`${command.deployment}:${next}:${contentHash}`).digest("hex")}`;
    const snapshot=PublishedContentSnapshotSchema.parse({schemaVersion:"1",snapshotId,deployment:command.deployment,revision:next,previousSnapshotId:active?.snapshot_id??null,contentHash,...content,generatedAt:this.now().toISOString()});
    const eligiblePlatforms=await(this.options.seoEligibility?.()??Promise.resolve([]));const seoTechnical=deriveSeoTechnicalView({snapshot,activeSnapshot:active?PublishedContentSnapshotSchema.parse(active.payload):null,eligiblePlatforms,generatedAt:this.now().toISOString()});if(seoTechnical.blockerCount>0)throw new AdminContentBoundaryError("The snapshot violates technical SEO publication rules.");
    const identity=this.identity(command.idempotencyKey,command,actor);const accepted=await this.options.publication.publish(command,snapshot,publication.affectedPaths,identity);const success=await (this.options.revalidator?.(publication.affectedPaths,snapshotId)??Promise.resolve(false));return this.options.publication.completePropagation(snapshotId,accepted.commandId,success);
  }
  async rollback(raw:unknown,actor:string){const command=AdminContentRollbackCommandSchema.parse(raw);if(command.deployment!==this.options.deployment)throw new AdminContentBoundaryError("The publication deployment is outside this Admin instance.");const identity=this.identity(command.idempotencyKey,command,actor);const accepted=await this.options.publication.rollback(command,identity);const pending=await this.options.publication.getLatest(command.deployment);const paths=Array.isArray(pending?.affected_paths)?pending.affected_paths.filter((item):item is string=>typeof item==="string"):[];const success=pending?await(this.options.revalidator?.(paths,pending.snapshot_id)??Promise.resolve(false)):false;return pending?this.options.publication.completePropagation(pending.snapshot_id,accepted.commandId,success):accepted;}
  async retryPropagation(raw:unknown,actor:string){const command=AdminContentRetryPropagationCommandSchema.parse(raw);const identity=this.identity(command.idempotencyKey,command,actor);const pending=await this.options.publication.getLatest(command.deployment);if(!pending||pending.snapshot_id!==command.snapshotId||pending.propagation_state!=="propagation_failed")throw new AdminContentBoundaryError("Only the latest failed snapshot can be retried.");const paths=Array.isArray(pending.affected_paths)?pending.affected_paths.filter((item):item is string=>typeof item==="string"):[];const success=await(this.options.revalidator?.(paths,pending.snapshot_id)??Promise.resolve(false));return this.options.publication.markPropagation(command,success,identity);}
  async rebuildSnapshot(raw:unknown,actor:string){const command=AdminContentRebuildSnapshotCommandSchema.parse(raw);if(command.deployment!==this.options.deployment)throw new AdminContentBoundaryError("The snapshot deployment is outside this Admin instance.");const identity=this.identity(command.idempotencyKey,command,actor);const pending=await this.options.publication.rebuild(command,identity);if(!pending.execute)return pending.receipt;const success=await(this.options.revalidator?.(pending.paths,pending.snapshotId)??Promise.resolve(false));return this.options.publication.completePropagation(pending.snapshotId,pending.receipt.commandId,success);}
  async invalidateContentCache(raw:unknown,actor:string){const command=AdminContentInvalidateCacheCommandSchema.parse(raw);if(command.deployment!==this.options.deployment)throw new AdminContentBoundaryError("The cache scope is outside this Admin instance.");const identity=this.identity(command.idempotencyKey,command,actor);const pending=await this.options.publication.beginCacheInvalidation(command,identity);if(!pending.execute)return pending.receipt;const success=await(this.options.revalidator?.(pending.paths,command.snapshotId)??Promise.resolve(false));return this.options.publication.completeCacheInvalidation(command.snapshotId,pending.receipt.commandId,success);}
  async getSettingsRecoveryView(){
    if(!this.options.runtime||!this.options.settings)throw new AdminContentBoundaryError("Settings readiness is unavailable.");
    const [content,publication,runtime,active]=await Promise.all([this.getView(),this.getPublicationView(),this.options.runtime(),this.options.publication.getActive(this.options.deployment)]);
    const identityByLocale=new Map(content.sharedContent.map(item=>[item.locale,item]));
    const siteIdentity=content.locales.map(({locale,effective})=>{const item=identityByLocale.get(locale);return{locale,revision:item?.revision??null,state:item?.state??"missing" as const,siteName:item?.content.siteName??"TikDD",navigationLabel:item?.content.navigationLabel??effective.displayName,footerTagline:item?.content.footerTagline??"TikDD",legalNoticeMarkdown:item?.content.legalNoticeMarkdown??"Publish only reviewed public content.",defaultSocial:{title:item?.content.defaultSocialTitle??null,description:item?.content.defaultSocialDescription??null,imageAssetId:item?.content.defaultSocialImageAssetId??null}};});
     const defaultLocale=content.locales.find(({effective})=>effective.isDefault)?.locale;if(!defaultLocale)throw new AdminContentBoundaryError("The default locale is unavailable.");
     const defaultShared=identityByLocale.get(defaultLocale);
     const siteIntegrations=defaultShared?.content.siteIntegrations??{googleAnalyticsMeasurementId:null,googleAdsensePublisherId:null};
     const publishedSiteIntegrations=active
       ? PublishedContentSnapshotSchema.parse(active.payload).siteIntegrations
       : {googleAnalyticsMeasurementId:null,googleAdsensePublisherId:null};
    const affectedPaths=active&&Array.isArray(active.affected_paths)?active.affected_paths.filter((item):item is string=>typeof item==="string"):[];
    const snapshotState=runtime.state==="unavailable"||!active?"unavailable":publication.propagationState==="propagation_failed"||runtime.state==="degraded"?"degraded":"ready";
    const present=this.options.settings.secretPresence;
     return AdminSettingsRecoveryViewSchema.parse({schemaVersion:"1",generatedAt:this.now().toISOString(),siteIdentity,locales:content.locales.map(({effective})=>({locale:effective.locale,revision:effective.revision,displayName:effective.displayName,direction:effective.direction,fallbackLocale:effective.fallbackLocale,enabled:effective.enabled,isDefault:effective.isDefault,state:effective.state})),publicationDefaults:{defaultLocale,fallbackMaySatisfyPublication:false,requiredPagePolicy:"complete_code_owned_set"},siteIntegrations,publishedSiteIntegrations,infrastructure:{deployment:runtime.deployment,region:runtime.region,ownerAccess:{mode:"password",state:"configured"},edge:{cloudflare:this.options.settings.edge.cloudflareConfigured?"configured":"missing",nginx:this.options.settings.edge.nginxConfigured?"configured":"missing"},state:runtime.state,dependencies:runtime.dependencies,scheduler:runtime.scheduler,snapshot:{state:snapshotState,activeSnapshotId:active?.snapshot_id??null,activeRevision:active?Number(active.revision):null,latestRevision:publication.currentRevision,propagationState:publication.propagationState,affectedPathCount:affectedPaths.length}},secretPresence:[{id:"origin_proof",state:present.originProof?"configured":"missing"},{id:"csrf_signing",state:present.csrfSigning?"configured":"missing"},{id:"command_signing",state:present.commandSigning?"configured":"missing"},{id:"web_revalidation",state:present.webRevalidation?"configured":"missing"}],recovery:{retryPublication:{available:publication.propagationState==="propagation_failed"&&publication.pendingSnapshotId!==null,snapshotId:publication.pendingSnapshotId},rebuildSnapshot:{available:Boolean(active)&&publication.propagationState!=="propagating"&&affectedPaths.length<=100,sourceSnapshotId:active?.snapshot_id??null},invalidateContentCache:{available:Boolean(active)&&publication.propagationState==="propagated"&&affectedPaths.length>0&&affectedPaths.length<=100,snapshotId:active?.snapshot_id??null,affectedPathCount:affectedPaths.length},rollbackCandidates:publication.rollbackCandidates.filter(candidate=>candidate.snapshotId!==active?.snapshot_id)}});
  }
}

function AdminLocaleRevisionSchemaCompat(command:ReturnType<typeof AdminLocaleDraftCommandSchema.parse>,actor:string,createdAt:string):AdminLocaleRevision{return{schemaVersion:"1",locale:command.locale,revision:command.expectedRevision===null?1:command.expectedRevision+1,displayName:command.displayName,direction:command.direction,fallbackLocale:command.fallbackLocale,enabled:command.enabled,isDefault:command.isDefault,state:command.state,reason:command.reason,actorSubject:actor,createdAt};}
