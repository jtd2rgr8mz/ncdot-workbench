/* ---- building a v32 entry line ---- */
function optList(opts,cur,titles){return opts.map(function(o,i){var v=i===0?"":o;return "<option value='"+esc(v)+"'"+(v===cur?" selected":"")+(titles&&titles[o]?" title='"+esc(titles[o])+"'":"")+">"+esc(o)+"</option>";}).join("");}
function fld(id,key,attrs){return " data-r='"+id+"' data-f='"+key+"' "+(attrs||"");}
function routeHtml(id,r,tag){
  return "<select"+fld(id,tag+"prefix")+">"+optList(ROUTE_PREFIXES,r.prefix)+"</select> "+
    "<input type='number' class='numberField' min='1' max='9999' step='1' placeholder='road #'"+fld(id,tag+"number")+" value='"+esc(r.number)+"'>&nbsp; "+
    "<select"+fld(id,tag+"suffix")+">"+optList(ROUTE_SUFFIXES,r.suffix)+"</select>&nbsp; "+
    "<span class='dirCell' data-dtag='"+tag+"'>"+dirSel(id,r,tag)+"</span>";
}
function dirSel(id,r,tag){
  var opts=allowedDirections(r), cur=r.direction||"";
  var h="<select"+fld(id,tag+"direction")+" data-sig='"+esc(opts.join("|"))+"'>"+optList(opts,cur);
  if(cur&&opts.indexOf(cur)<0)h+="<option value='"+esc(cur)+"' selected>"+esc(cur)+" (not for this route)</option>";
  return h+"</select>";
}
