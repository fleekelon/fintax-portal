export function cents(text:string, opts?:{signed?:boolean; max?:bigint}):bigint|null;
export function decimal(n:bigint):string;
export function amount(n:bigint):string;
export function quote(price:bigint,cost:bigint,change:bigint,qty:bigint,oldRate:bigint,rate:bigint):{
  original:bigint;current:bigint;impact:bigint;price:bigint;kept:bigint;qty:bigint;oldPrice:bigint;newCost:bigint;fees:bigint;previous:bigint|null
};
