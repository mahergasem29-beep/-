import React, { useEffect, useMemo, useState } from "react";
import { Button } from "../../components/Button";
import { Input } from "../../components/Input";
import { Badge } from "../../components/Badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "../../components/Tabs";
import styles from "./_index.module.css";
import { postData } from "../../endpoints/data_POST.schema";
import superjson from "superjson";
import { uploadFile } from "@floot/upload";
import { postUploadsStart } from "../../endpoints/uploads_start_POST.schema";
import { postSaveDocument } from "../../endpoints/documents_save_POST.schema";
import { postOpenDocument } from "../../endpoints/documents_open_POST.schema";

type Entry = { id: string; kind: "دخل" | "مصروف"; title: string; amount: string | number; entryDate: string | Date; currency: string };
type Debt = { id: string; person: string; note: string; amount: string | number; direction: "لي" | "عليّ"; currency: string };
type Doc = { id: string; name: string; category: string; createdAt: string | Date; fileName?: string|null; fileType?: string|null; fileSize?: string|number|null; storageKey?: string|null };

export default function Home() {
  const [entries,setEntries]=useState<Entry[]>([]);
  const [debts,setDebts]=useState<Debt[]>([]);
  const [docs,setDocs]=useState<Doc[]>([]);
  const [loadError,setLoadError]=useState("");
  const [saving,setSaving]=useState(false);
  const [entryKind,setEntryKind]=useState<"دخل"|"مصروف">("دخل");
  const [title,setTitle]=useState("");
  const [amount,setAmount]=useState("");
  const [person,setPerson]=useState("");
  const [debtAmount,setDebtAmount]=useState("");
  const [direction,setDirection]=useState<"لي"|"عليّ">("لي");
  const [docName,setDocName]=useState("");
  const [docBody,setDocBody]=useState("");
  const [docCategory,setDocCategory]=useState("عام");
  const [query,setQuery]=useState("");
  const [selectedFile,setSelectedFile]=useState<File|null>(null);
  const [uploading,setUploading]=useState(false);
  const [uploadMessage,setUploadMessage]=useState("");

  const reload=async()=>{
    const response=await fetch("/_api/data");
    if(!response.ok) throw new Error("تعذر تحميل البيانات");
    const data=superjson.parse<any>(await response.text());
    setEntries(data.entries??[]);setDebts(data.debts??[]);setDocs(data.documents??[]);
  };
  useEffect(()=>{reload().catch(()=>setLoadError("تعذر تحميل البيانات المحفوظة. تحقق من الاتصال ثم أعد تحميل الصفحة."));},[]);
  const totals=useMemo(()=>{
    const income=entries.filter(x=>x.kind==="دخل").reduce((s,x)=>s+Number(x.amount),0);
    const expense=entries.filter(x=>x.kind==="مصروف").reduce((s,x)=>s+Number(x.amount),0);
    return {income,expense,balance:income-expense,receivable:debts.filter(x=>x.direction==="لي").reduce((s,x)=>s+Number(x.amount),0),payable:debts.filter(x=>x.direction==="عليّ").reduce((s,x)=>s+Number(x.amount),0)};
  },[entries,debts]);
  const money=(n:number)=>new Intl.NumberFormat("ar-SA",{maximumFractionDigits:2}).format(n);

  const addEntry=async()=>{
    const n=Number(amount);if(!title.trim()||!Number.isFinite(n)||n<=0)return;
    setSaving(true);try{await postData({type:"entry",kind:entryKind,title:title.trim(),amount:n,currency:"SAR"});await reload();setTitle("");setAmount("");setLoadError("");}
    catch{setLoadError("لم يتم حفظ الحركة. حاول مرة أخرى.");}finally{setSaving(false);}
  };
  const addDebt=async()=>{
    const n=Number(debtAmount);if(!person.trim()||!Number.isFinite(n)||n<=0)return;
    setSaving(true);try{await postData({type:"debt",person:person.trim(),amount:n,direction,note:"",currency:"SAR"});await reload();setPerson("");setDebtAmount("");setLoadError("");}
    catch{setLoadError("لم يتم حفظ الدين. حاول مرة أخرى.");}finally{setSaving(false);}
  };
  const addDoc=async()=>{
    if(!docName.trim())return;setSaving(true);
    try{await postData({type:"doc",name:docName.trim(),category:docCategory});await reload();setDocName("");setLoadError("");}
    catch{setLoadError("لم يتم حفظ سجل المستند.");}finally{setSaving(false);}
  };
  const uploadDocument=async()=>{
    if(!selectedFile)return;
    if(selectedFile.size>100*1024*1024){setUploadMessage("الحد الأقصى لحجم الملف 100 ميجابايت.");return;}
    if(!selectedFile.type||/html|javascript|xml/i.test(selectedFile.type)){setUploadMessage("نوع الملف غير مدعوم. استخدم PDF أو صورة أو مستنداً عادياً.");return;}
    setUploading(true);setUploadMessage("جارٍ رفع الملف بأمان...");
    try{
      const uploaded=await uploadFile(selectedFile,{start:file=>postUploadsStart({name:file.name,type:file.type,size:file.size})}) as {target:{storageFilename:string};completed?:{ok:boolean;error:{message:string}}};
      const {target,completed}=uploaded;if(completed&&!completed.ok)throw new Error(completed.error.message);
      await postSaveDocument({name:docName.trim()||selectedFile.name,category:docCategory,storageFilename:target.storageFilename,fileType:selectedFile.type,fileSize:selectedFile.size});
      await reload();setDocName("");setSelectedFile(null);setUploadMessage("تم حفظ المستند بنجاح.");setLoadError("");
    }catch(error){setUploadMessage(error instanceof Error?error.message:"تعذر رفع المستند. حاول مرة أخرى.");}finally{setUploading(false);}
  };
  const openDocument=async(doc:Doc)=>{
    try{const result=await postOpenDocument({id:doc.id});window.open(result.url,"_blank","noopener,noreferrer");}
    catch{setUploadMessage("تعذر فتح المستند حالياً.");}
  };
  const exportBackup=()=>{
    const payload={app:"خزنتي",version:1,exportedAt:new Date().toISOString(),entries,debts,documents:docs};
    const blob=new Blob([JSON.stringify(payload,null,2)],{type:"application/json;charset=utf-8"});
    const url=URL.createObjectURL(blob);const link=document.createElement("a");link.href=url;link.download=`khaznaty-backup-${new Date().toISOString().slice(0,10)}.json`;link.click();URL.revokeObjectURL(url);
  };
  const prepareTextDocument=()=>{
    if(!docName.trim()||!docBody.trim()){setUploadMessage("اكتب عنوان المستند ومحتواه أولاً.");return;}
    setSelectedFile(new File([docBody],`${docName.trim().replace(/[^\\p{L}\\p{N}._-]+/gu,"_")}.txt`,{type:"text/plain;charset=utf-8"}));
    setUploadMessage("تم تجهيز المستند النصي. اضغط رفع المستند وحفظه.");
  };

  return <>
    <title>خزنتي – إدارتي الشخصية</title>
    <meta name="description" content="إدارة المستندات والدخل والمصروفات والديون في مكان واحد."/>
    <meta name="theme-color" content="#0b1220"/>
    <link rel="manifest" href="/manifest.json"/>
    <main className={styles.app} dir="rtl">
      {loadError&&<div role="alert" className={styles.notice}>{loadError}</div>}
      <header className={styles.header}><div><span className={styles.eyebrow}>مساحتك الشخصية الآمنة</span><h1>خزنتي</h1><p>إدارة مستنداتك وأموالك في مكان واحد</p></div><div className={styles.avatar}>م</div></header>
      <section className={styles.balanceCard}>
        <div className={styles.cardTop}><span>صافي الرصيد المسجل</span><Badge variant="success">ملخص مالي</Badge></div>
        <strong className={styles.balance}>{money(totals.balance)}</strong><span className={styles.currency}>وحدة نقدية · حسب العملة التي تسجلها</span>
        <div className={styles.metrics}><div><span>إجمالي الدخل</span><b>{money(totals.income)}</b></div><div><span>إجمالي المصروف</span><b>{money(totals.expense)}</b></div></div>
      </section>
      <section className={styles.debtGrid}><div className={styles.stat}><span>مستحقات لي</span><b>{money(totals.receivable)}</b></div><div className={styles.stat}><span>ديون عليّ</span><b>{money(totals.payable)}</b></div></section>
      <Tabs defaultValue="finance" dir="rtl">
        <TabsList className={styles.tabs}><TabsTrigger value="finance">الحسابات</TabsTrigger><TabsTrigger value="debts">الديون</TabsTrigger><TabsTrigger value="docs">المستندات</TabsTrigger></TabsList>
        <TabsContent value="finance">
          <section className={styles.panel}><div className={styles.sectionHead}><div><h2>إضافة حركة مالية</h2><p>سجّل دخلاً أو مصروفاً جديداً</p></div></div>
            <div className={styles.kindSwitch}><Button variant={entryKind==="دخل"?"primary":"outline"} onClick={()=>setEntryKind("دخل")}>دخل</Button><Button variant={entryKind==="مصروف"?"primary":"outline"} onClick={()=>setEntryKind("مصروف")}>مصروف</Button></div>
            <div className={styles.form}><Input placeholder="البيان أو الوصف" value={title} onChange={e=>setTitle(e.target.value)}/><Input placeholder="المبلغ" inputMode="decimal" type="number" min="0" value={amount} onChange={e=>setAmount(e.target.value)}/><Button onClick={addEntry} disabled={saving} className={styles.full}>حفظ الحركة</Button></div>
          </section>
          <section className={styles.panel}><div className={styles.sectionHead}><h2>آخر الحركات</h2><Badge variant="secondary">{entries.length} حركة</Badge></div>
            {entries.length===0?<p className={styles.empty}>لا توجد حركات بعد. ابدأ بإضافة دخلك ومصروفاتك.</p>:entries.map(x=><div className={styles.listRow} key={x.id}><div><b>{x.title}</b><span>{x.kind} · {String(x.entryDate).slice(0,10)}</span></div><strong className={x.kind==="دخل"?styles.positive:styles.negative}>{x.kind==="دخل"?"+":"−"} {money(Number(x.amount))}</strong></div>)}
          </section>
        </TabsContent>
        <TabsContent value="debts">
          <section className={styles.panel}><div className={styles.sectionHead}><div><h2>إدارة الديون</h2><p>سجّل المبالغ لك أو عليك</p></div></div>
            <div className={styles.kindSwitch}><Button variant={direction==="لي"?"primary":"outline"} onClick={()=>setDirection("لي")}>مبلغ لي</Button><Button variant={direction==="عليّ"?"primary":"outline"} onClick={()=>setDirection("عليّ")}>مبلغ عليّ</Button></div>
            <div className={styles.form}><Input placeholder="اسم الشخص" value={person} onChange={e=>setPerson(e.target.value)}/><Input placeholder="المبلغ" type="number" min="0" value={debtAmount} onChange={e=>setDebtAmount(e.target.value)}/><Button onClick={addDebt} disabled={saving} className={styles.full}>إضافة للدّفتر</Button></div>
          </section>
          <section className={styles.panel}><h2>سجل الديون</h2>{debts.length===0?<p className={styles.empty}>لا توجد ديون مسجلة.</p>:debts.map(x=><div className={styles.listRow} key={x.id}><div><b>{x.person}</b><span>مبلغ {x.direction}</span></div><strong>{money(Number(x.amount))}</strong></div>)}</section>
        </TabsContent>
        <TabsContent value="docs">
          <section className={styles.panel}><div className={styles.sectionHead}><div><h2>مركز المستندات</h2><p>ارفع ملفاتك واحفظها في مساحة خاصة</p></div></div>
            <div className={styles.form}><Input placeholder="اسم المستند (اختياري)" value={docName} onChange={e=>setDocName(e.target.value)}/><Input placeholder="التصنيف: عقود، فواتير، هوية..." value={docCategory} onChange={e=>setDocCategory(e.target.value)}/>
              <textarea aria-label="محتوى مستند جديد" className={styles.documentEditor} placeholder="اكتب محتوى مستند جديد هنا..." rows={5} value={docBody} onChange={e=>setDocBody(e.target.value)}/>
              <Button variant="outline" onClick={prepareTextDocument} className={styles.full}>إنشاء مستند نصي من المحتوى</Button>
              <input aria-label="اختيار ملف" type="file" accept=".pdf,image/*,.doc,.docx,.xls,.xlsx,.txt" onChange={e=>setSelectedFile(e.target.files?.[0]??null)}/>
              {selectedFile&&<p className={styles.notice}>{selectedFile.name} · {(selectedFile.size/1024/1024).toFixed(2)} MB</p>}
              <Button onClick={uploadDocument} disabled={!selectedFile||uploading} className={styles.full}>{uploading?"جارٍ الرفع...":"رفع المستند وحفظه"}</Button>
              <Button variant="outline" onClick={addDoc} disabled={saving} className={styles.full}>إضافة سجل بدون ملف</Button>
              {uploadMessage&&<p role="status" className={styles.notice}>{uploadMessage}</p>}
            </div>
            <p className={styles.notice}>الملفات تحفظ بشكل خاص. الحد الأقصى 100 ميجابايت للملف.</p>
          </section>
          <section className={styles.panel}><div className={styles.sectionHead}><h2>المستندات المسجلة</h2><Badge variant="secondary">{docs.length}</Badge></div><Input placeholder="ابحث في المستندات" value={query} onChange={e=>setQuery(e.target.value)}/>
            {docs.filter(x=>x.name.includes(query)||x.category.includes(query)).map(x=><div className={styles.listRow} key={x.id}><div><b>{x.name}</b><span>{x.category} · {String(x.createdAt).slice(0,10)}</span></div>{x.storageKey?<Button size="sm" variant="outline" onClick={()=>openDocument(x)}>فتح</Button>:<Badge variant="outline">سجل فقط</Badge>}</div>)}
            {docs.length===0&&<p className={styles.empty}>لم تضف مستندات بعد.</p>}
          </section>
        </TabsContent>
      </Tabs>
      <section className={styles.panel}><div className={styles.sectionHead}><div><h2>نسخة احتياطية</h2><p>احتفظ بنسخة من سجلاتك المالية والمستندات المفهرسة</p></div></div><Button variant="outline" className={styles.full} onClick={exportBackup}>تصدير نسخة احتياطية JSON</Button></section>
      <footer className={styles.footer}>خزنتي · بياناتك محفوظة في مساحتك الخاصة</footer>
    </main>
  </>;
}
