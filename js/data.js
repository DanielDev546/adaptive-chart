export const sampleBankData = [
  {date:"2026-01-05",category:"Food",amount:18500,type:"Expense",description:"Grocery purchase"},
  {date:"2026-01-08",category:"Transport",amount:7500,type:"Expense",description:"Ride and fuel"},
  {date:"2026-01-12",category:"Salary",amount:250000,type:"Income",description:"Monthly salary"},
  {date:"2026-01-15",category:"Utilities",amount:22000,type:"Expense",description:"Electricity"},
  {date:"2026-01-18",category:"Shopping",amount:34000,type:"Expense",description:"Household items"},
  {date:"2026-02-03",category:"Food",amount:21000,type:"Expense",description:"Groceries"},
  {date:"2026-02-07",category:"Transport",amount:9200,type:"Expense",description:"Transport"},
  {date:"2026-02-12",category:"Salary",amount:250000,type:"Income",description:"Monthly salary"},
  {date:"2026-02-16",category:"Utilities",amount:18500,type:"Expense",description:"Internet and power"},
  {date:"2026-02-20",category:"Health",amount:12500,type:"Expense",description:"Pharmacy"},
  {date:"2026-03-04",category:"Food",amount:19500,type:"Expense",description:"Groceries"},
  {date:"2026-03-09",category:"Transport",amount:8100,type:"Expense",description:"Transport"},
  {date:"2026-03-12",category:"Salary",amount:250000,type:"Income",description:"Monthly salary"},
  {date:"2026-03-17",category:"Shopping",amount:47000,type:"Expense",description:"Clothing"},
  {date:"2026-03-21",category:"Utilities",amount:20500,type:"Expense",description:"Electricity"}
];

export function parseCSV(text) {
  const rows = text.trim().split(/\r?\n/).filter(Boolean).map(line => {
    const out=[]; let cell="", quoted=false;
    for(let i=0;i<line.length;i++){
      const ch=line[i];
      if(ch === '"' && line[i+1] === '"' && quoted){cell+='"';i++;}
      else if(ch === '"') quoted=!quoted;
      else if(ch === ',' && !quoted){out.push(cell.trim());cell="";}
      else cell+=ch;
    }
    out.push(cell.trim()); return out;
  });
  if(rows.length<2) throw new Error("The CSV needs a header and at least one data row.");
  const headers=rows[0].map(h=>h.trim());
  return rows.slice(1).map(row=>Object.fromEntries(headers.map((h,i)=>[h,row[i] ?? ""])));
}
