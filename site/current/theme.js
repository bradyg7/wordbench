// The system palette and all navigation work without this optional control.
{
 const key = 'wordbench.theme'
 const root = document.documentElement
 function restore(){
   let choice = 'auto'
   try { choice = sessionStorage.getItem(key) } catch {}
   root.dataset.theme = ['light','dark'].includes(choice) ? choice : 'auto'
 }
 restore()
 addEventListener('DOMContentLoaded', () => {
   const menu = document.querySelector('#theme')
   const sync=()=>{menu.querySelector('input[value="'+root.dataset.theme+'"]').checked=true}
   sync()
   menu.hidden = false
   menu.addEventListener('change', ({target}) => {
     root.dataset.theme = target.value
     try {
       if(target.value === 'auto') sessionStorage.removeItem(key)
       else sessionStorage.setItem(key, target.value)
     } catch {}
   })
   addEventListener('pageshow', e => {
     if(e.persisted) { restore(); sync() }
   })
 })
}
