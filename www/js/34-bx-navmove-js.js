
(function(){var n=0,iv=setInterval(function(){var u=document.getElementById('bu'),d=document.getElementById('bd');
if(u&&d&&document.getElementById('vpframe')){if(u.parentNode!==document.body){document.body.appendChild(u);document.body.appendChild(d)}clearInterval(iv)}else if(++n>200)clearInterval(iv)},150)})();
