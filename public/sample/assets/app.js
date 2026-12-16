(function(){
var f=document.getElementById('quote-form'),ok=document.getElementById('quote-ok');
if(!f)return;
f.addEventListener('submit',function(ev){
 var demo=f.getAttribute('data-demo')==='true';
 if(demo){ev.preventDefault();
  if(!f.checkValidity()){f.reportValidity();return;}
  ok.classList.add('show');ok.focus();f.reset();}
});
})();
