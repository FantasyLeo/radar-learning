  const byLesson={
    A1:echo, A2:iqView, A3:dft, A4:sampling, A5:correlation,
    B1:echo, B2:pathPower, B3:correlation, B4:echo,
    C1:unpack, C2:cube, C3:detection, C4:detection, C5:cube,
    D1:cube, D2:monopulse, D3:movingChirp, D4:arrayIndex,
    E1:recorder, E2:recorder, E3:unpack, E4:detection,
    F1:unpack, F2:recorder
  }
  const supplements={A4:chirpViews}
  function mountPanel(definition,element,onChange) {
    if(!definition||!element)return
    const panel=document.createElement('section')
    panel.className='course-demo'
    panel.setAttribute('aria-label',definition.title)
    const state=Object.fromEntries(definition.controls.map(c=>[c.key,c.initial]))
    const fields=definition.controls.map(control=>{
      if(control.entries){
        return `<label><span>${control.label}</span><select data-key="${control.key}">${control.entries.map(([value,text])=>`<option value="${value}" ${value===control.initial?'selected':''}>${text}</option>`).join('')}</select></label>`
      }
      return `<label><span>${control.label}<output data-value="${control.key}">${control.initial} ${control.unit}</output></span><input type="range" data-key="${control.key}" min="${control.min}" max="${control.max}" step="${control.step}" value="${control.initial}" aria-label="${control.label}${control.unit?`（${control.unit}）`:''}"></label>`
    }).join('')
    panel.innerHTML=`<h3>${definition.title}</h3>${definition.intro?.() || ''}<p class="cd-task">${definition.task}</p><div class="cd-controls">${fields}</div>
      <div class="cd-stage"></div>`
    const stage=panel.querySelector('.cd-stage')
    let playing=false
    function updatePlayback(){
      const button=stage.querySelector('[data-play-echo]')
      if(!button)return
      button.setAttribute('aria-pressed',String(playing))
      button.textContent=playing?'暂停慢动作':'播放慢动作'
      stage.querySelector('.cd-ruler').dataset.play=String(playing)
    }
    function draw(){
      const expanded = new Set(Array.from(stage.querySelectorAll('[data-demo-detail][open]'), detail => detail.dataset.demoDetail))
      stage.innerHTML=definition.draw(state)
      for (const detail of stage.querySelectorAll('[data-demo-detail]')) detail.open=expanded.has(detail.dataset.demoDetail)
      updatePlayback()
      onChange?.(state)
    }
    function select(key,value){
      state[key]=Number(value)
      const control=definition.controls.find(c=>c.key===key)
      const output=panel.querySelector(`[data-value="${key}"]`)
      if(output)output.textContent=`${state[key]} ${control.unit}`
      draw()
    }
    panel.addEventListener('input',event=>{
      const key=event.target.dataset.key
      if(!Object.hasOwn(state,key))return
      select(key,event.target.value)
    })
    panel.addEventListener('click',event=>{
      if(event.target.closest('[data-play-echo]')){playing=!playing;updatePlayback()}
      const point=event.target.closest('[data-demo-key]')
      if(point){
        const {demoKey,demoValue}=point.dataset
        panel.querySelector(`input[data-key="${demoKey}"]`).value=demoValue
        select(demoKey,demoValue)
      }
    })
    element.replaceChildren(panel)
    draw()
  }
  globalThis.CourseDemos=Object.freeze({
    has:id=>Object.hasOwn(byLesson,id),
    title:id=>byLesson[id]?.title,
    mount:(id,element,onChange)=>mountPanel(byLesson[id],element,onChange),
    hasSupplement:id=>Object.hasOwn(supplements,id),
    mountSupplement:(id,element)=>mountPanel(supplements[id],element)
  })
