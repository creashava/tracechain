import{A as e,C as t,D as n,E as r,H as i,L as a,O as o,P as s,n as c}from"./TraceChainContext-D6dyW_Zb.js";import"./BlockchainBadge-Bw1rt-9g.js";import{t as l}from"./house-NnulvZtM.js";import{t as u}from"./scan-C7Xo8oEf.js";import{t as d}from"./BatchJourney-CbeRwuaF.js";import{i as f,o as p}from"./index-Do79LOpO.js";import{t as m}from"./PageTitle-f34Uxy29.js";import{t as h}from"./cryptoUtils-mRmyYVhx.js";import{t as g}from"./lib-DXLeCHLD.js";var _=n(`map-pin`,[[`path`,{d:`M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0`,key:`1r0f0z`}],[`circle`,{cx:`12`,cy:`10`,r:`3`,key:`ilqhr7`}]]),v=n(`user`,[[`path`,{d:`M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2`,key:`975kel`}],[`circle`,{cx:`12`,cy:`7`,r:`4`,key:`17ys0d`}]]),y=i(a(),1),b=g(),x=o();function S(){let n=s(),{addToast:i}=p(),{getBatchChain:a}=c(),o=new URLSearchParams(n.search).get(`batch`)?.toUpperCase()??``,[g,S]=(0,y.useState)(o),C=g||o,w=(0,y.useMemo)(()=>C?a(C.trim().toUpperCase()):null,[C,a]),[T,E]=(0,y.useState)({status:`pending`,message:``});(0,y.useEffect)(()=>{async function e(){if(!w?.batch){E({status:`pending`,message:``});return}E({status:`verifying`,message:`Verifying data integrity...`});try{let{batch:e,transitLog:t,processingLog:n,manufacturingLog:r}=w,i=!0,a=0,o=async(e,t,n)=>{if(!t)return!0;let r;if(n===`Origin`?r={sourceType:e.sourceType,herbName:e.herbName,latinName:e.latinName,productName:e.productName,formulationTarget:e.formulationTarget,actorId:e.actorId,weightKg:e.weightKg,quantityKg:e.quantityKg,gpsLat:e.gpsLat,gpsLong:e.gpsLong,harvestDate:e.harvestDate,daysSinceHarvest:e.daysSinceHarvest,organicCertified:e.organicCertified,pesticideUsed:e.pesticideUsed,moistureContentPct:e.moistureContentPct,notes:e.notes}:n===`Transit`?r={batchId:e.batchId,collectorId:e.collectorId,transitTimeHours:e.transitTimeHours,distanceKm:e.distanceKm,newWeightKg:e.newWeightKg,expectedWeightKg:e.expectedWeightKg,weightVariancePct:e.weightVariancePct,numSourceBatches:e.numSourceBatches,qualityCheck:e.qualityCheck,collectionPointType:e.collectionPointType,visualQualityScore:e.visualQualityScore,humidityPct:e.humidityPct,rejectedBatchesCount:e.rejectedBatchesCount,storageTempC:e.storageTempC,destination:e.destination,gpsLat:e.gpsLat,gpsLong:e.gpsLong,notes:e.notes}:n===`Processing`?r={batchId:e.batchId,processorId:e.processorId,processType:e.processType,startTime:e.startTime,endTime:e.endTime,processingTimeHours:e.processingTimeHours,inputWeightKg:e.inputWeightKg,outputWeightKg:e.outputWeightKg,temperature:e.temperature,moistureContentPct:e.moistureContentPct,qualityResult:e.qualityResult}:n===`Manufacturing`&&(r=e.qrPayload),r){let e=await h(r);return a++,e===t}return!0},s=[];await o(e,e.dataHash,`Origin`)||(i=!1,s.push(`Origin (Source)`)),t&&!await o(t,t.dataHash,`Transit`)&&(i=!1,s.push(`Transit (Collector)`)),n&&!await o(n,n.dataHash,`Processing`)&&(i=!1,s.push(`Processing (Unit)`)),r&&!await o(r,r.dataHash,`Manufacturing`)&&(i=!1,s.push(`Manufacturing (Final)`)),E(a===0?{status:`unknown`,message:`Legitimate Legacy Data (pre-blockchain)`}:i?{status:`verified`,message:`✓ Data Integrity Verified (Blockchain Proof Match)`}:{status:`failed`,message:`⚠️ TAMPERING DETECTED in stages: ${s.join(`, `)}`})}catch{E({status:`error`,message:`Error during integrity verification`})}}e()},[w]);function D(e){if(e.preventDefault(),!a(g.trim().toUpperCase())?.batch){i({type:`error`,title:`Batch not found`,message:`Check the QR payload or enter a valid batch ID.`});return}}return(0,x.jsxs)(`div`,{className:`page-shell`,children:[(0,x.jsx)(m,{title:`Consumer Verify`}),(0,x.jsxs)(`main`,{className:`app-content consumer-portal-layout`,children:[(0,x.jsxs)(`div`,{className:`main-inquiry-view`,children:[(0,x.jsxs)(`header`,{className:`page-header`,style:{display:`flex`,justifyContent:`space-between`,alignItems:`flex-start`},children:[(0,x.jsxs)(`div`,{children:[(0,x.jsxs)(`div`,{className:`eyebrow`,style:{display:`flex`,alignItems:`center`,gap:6},children:[(0,x.jsx)(t,{size:14,className:`text-accent`}),`TraceChain Verification`]}),(0,x.jsx)(`h1`,{className:`page-title`,children:`Seed-to-Shelf Transparency`}),(0,x.jsx)(`p`,{className:`page-subtitle`,children:`Enter your batch ID to unlock the cryptographically verified journey of your herbal supplement.`})]}),(0,x.jsxs)(e,{to:`/`,className:`ghost-button`,style:{display:`flex`,alignItems:`center`,gap:8,padding:`8px 16px`},children:[(0,x.jsx)(l,{size:18}),`Return Home`]})]}),(0,x.jsxs)(`form`,{className:`search-panel`,onSubmit:D,children:[(0,x.jsxs)(`label`,{className:`field-group`,children:[(0,x.jsx)(`span`,{className:`field-label`,children:`Verification Batch Code`}),(0,x.jsx)(`input`,{className:`text-input`,value:g,onChange:e=>S(e.target.value.toUpperCase()),placeholder:`e.g. TC-B5-2024`,style:{fontSize:`1.2rem`,padding:`16px`}})]}),(0,x.jsx)(`button`,{className:`button`,type:`submit`,style:{padding:`0 32px`},children:`Verify Integrity`})]}),T.message&&(0,x.jsx)(`div`,{className:`risk-banner ${T.status===`verified`?`risk-clean`:T.status===`failed`?`risk-danger`:``}`,style:{margin:`24px 0`,textAlign:`center`,fontWeight:800,padding:16,borderRadius:12,boxShadow:`var(--shadow-lg)`},children:T.message}),w?.batch?(0,x.jsx)(`div`,{style:{marginTop:24},children:(0,x.jsx)(d,{chain:w})}):(0,x.jsx)(`div`,{className:`empty-state`,style:{marginTop:40,background:`rgba(255,255,255,0.02)`,border:`1px dashed rgba(255,255,255,0.1)`},children:(0,x.jsxs)(`div`,{style:{opacity:.5},children:[(0,x.jsx)(u,{size:48,style:{marginBottom:12}}),(0,x.jsx)(`p`,{children:`Waiting for Batch ID lookup...`})]})})]}),w?.batch&&(0,x.jsx)(`aside`,{className:`profile-sidebar slide-in-right`,children:(0,x.jsxs)(`div`,{className:`sidebar-section`,children:[(0,x.jsx)(`div`,{className:`eyebrow`,children:`Supply Chain Profiles`}),(0,x.jsx)(`h3`,{className:`sidebar-title`,children:`Verified Stakeholders`}),(0,x.jsxs)(`div`,{className:`profile-card`,children:[(0,x.jsxs)(`div`,{className:`profile-header`,children:[(0,x.jsx)(`div`,{className:`profile-avatar`,children:(0,x.jsx)(v,{size:18})}),(0,x.jsxs)(`div`,{children:[(0,x.jsx)(`div`,{className:`profile-name`,children:`Vajramul Herb Farm`}),(0,x.jsx)(`div`,{className:`profile-role`,children:`Primary Source`})]})]}),(0,x.jsxs)(`div`,{className:`profile-stats`,children:[(0,x.jsxs)(`div`,{className:`stat-row`,children:[(0,x.jsx)(_,{size:14}),(0,x.jsx)(`span`,{children:`Mysuru, Karnataka, IN`})]}),(0,x.jsxs)(`div`,{className:`stat-row`,children:[(0,x.jsx)(t,{size:14,className:`text-accent`}),(0,x.jsxs)(`span`,{children:[`Organic Certified: `,w.batch.organicCertified?`Full`:`No`]})]})]}),(0,x.jsx)(`button`,{className:`mini-pill`,style:{marginTop:12,width:`100%`,background:`rgba(0,229,160,0.1)`,border:`1px solid rgba(0,229,160,0.2)`},children:`View Farm Profile`})]}),(0,x.jsxs)(`div`,{className:`profile-card`,children:[(0,x.jsxs)(`div`,{className:`profile-header`,children:[(0,x.jsx)(`div`,{className:`profile-avatar`,children:(0,x.jsx)(r,{size:18})}),(0,x.jsxs)(`div`,{children:[(0,x.jsx)(`div`,{className:`profile-name`,children:`Himalaya Bio-Labs`}),(0,x.jsx)(`div`,{className:`profile-role`,children:`Processing & Mfg`})]})]}),(0,x.jsxs)(`div`,{className:`profile-stats`,children:[(0,x.jsxs)(`div`,{className:`stat-row`,children:[(0,x.jsx)(_,{size:14}),(0,x.jsx)(`span`,{children:`Electronic City, Bengaluru`})]}),(0,x.jsxs)(`div`,{className:`stat-row`,children:[(0,x.jsx)(f,{size:14}),(0,x.jsx)(`span`,{children:`GMP Compliant Unit`})]})]})]}),(0,x.jsxs)(`div`,{className:`metric-item`,style:{background:`linear-gradient(135deg, rgba(0,229,160,0.1) 0%, rgba(31,41,55,0.2) 100%)`,marginTop:20},children:[(0,x.jsx)(`div`,{className:`eyebrow`,children:`Traceability Score`}),(0,x.jsx)(`div`,{style:{fontSize:`1.8rem`,fontWeight:900,color:`var(--accent)`},children:`100%`}),(0,x.jsx)(`div`,{className:`muted-text`,style:{fontSize:`0.72rem`},children:`Verified via Ethereum Sepolia`})]}),(0,x.jsxs)(`div`,{className:`profile-card`,style:{marginTop:20,textAlign:`center`},children:[(0,x.jsx)(`div`,{className:`eyebrow`,style:{marginBottom:12},children:`Batch Summary QR`}),(0,x.jsx)(`div`,{style:{background:`white`,padding:12,borderRadius:12,display:`inline-block`},children:(0,x.jsx)(b.QRCode,{size:140,value:JSON.stringify({batchId:w.batch.batchId,product:w.manufacturingLog?.productName??w.batch.herbName,status:`VERIFIED`})})}),(0,x.jsx)(`p`,{className:`muted-text`,style:{fontSize:`0.7rem`,marginTop:10},children:`Scan to share this batch journey summary.`})]}),w.transitLog&&(0,x.jsxs)(`div`,{className:`profile-card`,style:{marginTop:20},children:[(0,x.jsx)(`div`,{className:`eyebrow`,children:`Aggregation Intelligence`}),(0,x.jsxs)(`div`,{style:{marginTop:12},children:[(0,x.jsxs)(`div`,{style:{display:`flex`,justifyContent:`space-between`,marginBottom:8},children:[(0,x.jsx)(`span`,{className:`muted-text`,style:{fontSize:`0.8rem`},children:`Source Batches:`}),(0,x.jsx)(`span`,{style:{fontWeight:700},children:w.transitLog.numSourceBatches||1})]}),(0,x.jsxs)(`div`,{style:{display:`flex`,justifyContent:`space-between`,marginBottom:8},children:[(0,x.jsx)(`span`,{className:`muted-text`,style:{fontSize:`0.8rem`},children:`Weight Variance:`}),(0,x.jsxs)(`span`,{style:{fontWeight:700,color:Math.abs(w.transitLog.weightVariancePct||0)>10?`var(--danger)`:`var(--accent)`},children:[w.transitLog.weightVariancePct>0?`+`:``,w.transitLog.weightVariancePct||0,`%`]})]}),(0,x.jsxs)(`div`,{style:{display:`flex`,justifyContent:`space-between`,marginBottom:8},children:[(0,x.jsx)(`span`,{className:`muted-text`,style:{fontSize:`0.8rem`},children:`Humidity check:`}),(0,x.jsxs)(`span`,{style:{fontWeight:700},children:[w.transitLog.humidityPct||45,`%`]})]}),(0,x.jsxs)(`div`,{style:{display:`flex`,justifyContent:`space-between`},children:[(0,x.jsx)(`span`,{className:`muted-text`,style:{fontSize:`0.8rem`},children:`Quality Score:`}),(0,x.jsx)(`span`,{style:{color:`#fbbf24`},children:`⭐`.repeat(w.transitLog.visualQualityScore||5)})]})]})]})]})})]}),(0,x.jsx)(`style`,{children:`
        .consumer-portal-layout {
          display: grid;
          grid-template-columns: 1fr 320px;
          gap: 32px;
          align-items: start;
        }
        @media (max-width: 1024px) {
          .consumer-portal-layout {
            grid-template-columns: 1fr;
          }
        }
        .profile-sidebar {
          position: sticky;
          top: 32px;
        }
        .sidebar-section {
          background: rgba(255, 255, 255, 0.03);
          border: 1px solid rgba(255, 255, 255, 0.08);
          border-radius: 24px;
          padding: 24px;
        }
        .sidebar-title {
          font-size: 1.25rem;
          font-weight: 700;
          margin-bottom: 24px;
          color: var(--text);
        }
        .profile-card {
          background: rgba(255, 255, 255, 0.02);
          border: 1px solid rgba(255, 255, 255, 0.05);
          border-radius: 18px;
          padding: 16px;
          margin-bottom: 16px;
        }
        .profile-header {
          display: flex;
          gap: 12px;
          margin-bottom: 12px;
        }
        .profile-avatar {
          width: 40px;
          height: 40px;
          background: var(--surface-light);
          border-radius: 12px;
          display: flex;
          align-items: center;
          justify-content: center;
          color: var(--accent);
        }
        .profile-name {
          font-weight: 700;
          font-size: 0.95rem;
          color: var(--text);
        }
        .profile-role {
          font-size: 0.75rem;
          color: var(--subtext);
          text-transform: uppercase;
          letter-spacing: 0.05em;
        }
        .stat-row {
          display: flex;
          align-items: center;
          gap: 8px;
          font-size: 0.82rem;
          color: var(--subtext);
          margin-bottom: 6px;
        }
        .slide-in-right {
          animation: slideInRight 0.5s ease-out;
        }
        @keyframes slideInRight {
          from { transform: translateX(20px); opacity: 0; }
          to { transform: translateX(0); opacity: 1; }
        }
      `})]})}export{S as default};