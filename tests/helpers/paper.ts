// Synthetic two-question PDF. No disk fixtures, student data or network.
export function paper(count = 1) {
  const objects = ["<< /Type /Catalog /Pages 2 0 R >>",
    `<< /Type /Pages /Count ${count} /Kids [${Array.from({length:count},(_,i)=> (4+2*i)+" 0 R").join(" ")}] >>`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"];
  for (let i=0;i<count;i++) {
    const stream = `BT /F1 22 Tf 40 680 Td (Maths practice page ${i+1}) Tj 0 -80 Td (1. Answer = 720) Tj 0 -80 Td (2. Answer = 99) Tj ET\n`;
    objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 800] /Resources << /Font << /F1 3 0 R >> >> /Contents ${5+i*2} 0 R >>`,
      `<< /Length ${stream.length} >>\nstream\n${stream}endstream`);
  }
  let pdf = "%PDF-1.4\n";
  let offsets = "0000000000 65535 f \n";
  objects.forEach((obj,i)=>{
    offsets += String(pdf.length).padStart(10,"0")+" 00000 n \n";
    pdf += `${i+1} 0 obj\n${obj}\nendobj\n`;
  });
  return Buffer.from(pdf+`xref\n0 ${objects.length+1}\n${offsets}trailer\n<< /Root 1 0 R /Size ${objects.length+1} >>\nstartxref\n${pdf.length}\n%%EOF\n`);
}
