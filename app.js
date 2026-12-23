'use strict';
const $=id=>document.getElementById(id);
const rasterDefs={
 sentinel:{name:'Sentinel',desc:'Спутниковый снимок',color:'#617962'},
 landsat:{name:'Landsat',desc:'Спутниковый снимок',color:'#749089'},
 ndvi:{name:'NDVI',desc:'Индекс растительности (готовая цветовая визуализация)',color:'#73a654'},
 srtm:{name:'SRTM',desc:'Цифровая модель рельефа (готовая цветовая визуализация)',color:'#ad9670'},
 drone:{name:'БПЛА',desc:'Аэрофотоснимок · Мексика, исходная геопривязка',color:'#8d805b'},
 umbra:{name:'Umbra',desc:'Радиолокационный SAR-снимок · Джакарта, Индонезия, 20.12.2025',color:'#737d85'}
};
const vectorDefs={
 geology:{name:'Геология',desc:'Оцифрованные геологические полигоны',color:'#eacda9'},
 boundary:{name:'Граница',desc:'Административная граница Бакалинского района',color:'#dc6a13'},
 points:{name:'Точки',desc:'Учебные точки',color:'#237eaa'},
 lines:{name:'Линии',desc:'Учебные линии',color:'#6e4caa'},
 polygons:{name:'Полигоны',desc:'Учебные полигоны',color:'#eb8427'}
};
const rasterLayers={}, vectorLayers={}, selectedVectors=new Set(['boundary','geology']);
let selectedRaster=null, rasterMeta={}, boundaryExtent, noticeTimeout;
const settings={rasterOpacity:90,brightness:100,contrast:100,vectorOpacity:60,outlineWidth:2,polygonColor:'#eb8427',strokeColor:'#dc6a13'};
const osm=new ol.layer.Tile({source:new ol.source.OSM(),visible:true});
const sat=new ol.layer.Tile({source:new ol.source.XYZ({url:'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',attributions:'Tiles © Esri — World Imagery',maxZoom:19}),visible:false});
const graticule=new ol.layer.Graticule({strokeStyle:new ol.style.Stroke({color:'rgba(38,76,108,.55)',width:1,lineDash:[5,5]}),showLabels:true,wrapX:false,visible:false,zIndex:50});
const view=new ol.View({center:ol.proj.fromLonLat([53.82,55.15]),zoom:10,minZoom:2,maxZoom:20});
const map=new ol.Map({target:'map',layers:[osm,sat,graticule],view,controls:[new ol.control.Attribution({collapsible:true,collapsed:false}),new ol.control.ScaleLine({units:'metric'})]});
let basemapError=false;osm.getSource().on('tileloaderror',()=>{if(!basemapError){basemapError=true;notify('Часть тайлов подложки недоступна. Тематические слои работают независимо.');}});
const overlay=new ol.Overlay({element:$('popup'),positioning:'bottom-center',offset:[0,-12],autoPan:{animation:{duration:200}}});map.addOverlay(overlay);
function notify(message){clearTimeout(noticeTimeout);$('notice').textContent=message;$('notice').hidden=false;noticeTimeout=setTimeout(()=>$('notice').hidden=true,4200)}
function hidePopup(){overlay.setPosition(undefined);$('popup').hidden=true}
function hexRGBA(hex,a){return [parseInt(hex.slice(1,3),16),parseInt(hex.slice(3,5),16),parseInt(hex.slice(5,7),16),a]}
function makeStyle(key,f){
 const fill=settings.vectorOpacity/100,width=settings.outlineWidth;
 let color=vectorDefs[key].color, stroke=color, alpha=fill, dash;
 if(key==='geology'){color=f.get('color')||'#eacda9';stroke='#866e53';}
 if(key==='boundary'){stroke=settings.strokeColor;alpha=0;dash=[8,4];}
 if(key==='polygons'){color=settings.polygonColor;stroke=color;}
 if(key==='lines')dash=[10,4];
 const style=new ol.style.Style({fill:new ol.style.Fill({color:hexRGBA(color,alpha)}),stroke:new ol.style.Stroke({color:stroke,width:key==='boundary'?width+1:key==='geology'?Math.max(0.7,width*0.55):width,lineDash:dash}),image:new ol.style.Circle({radius:6,fill:new ol.style.Fill({color:'#237eaa'}),stroke:new ol.style.Stroke({color:'#fff',width:2})})});
 return style;
}
function fitExtent(extent){if(!extent||extent.some(x=>!Number.isFinite(x)))return;const mobile=innerWidth<650;view.fit(extent,{padding:mobile?[145,40,205,40]:[105,300,145,100],duration:450,maxZoom:18});}
function goHome(){if(boundaryExtent){fitExtent(boundaryExtent)}else{view.animate({center:ol.proj.fromLonLat([53.82,55.15]),zoom:10,duration:350})}}
function fitActive(){if(selectedRaster&&rasterMeta[selectedRaster])fitExtent(rasterMeta[selectedRaster].extent);else goHome()}
function pressState(id,isOn){const b=$('btn-'+id);if(b){b.classList.toggle('active',isOn);b.setAttribute('aria-pressed',String(isOn));}}
const remoteRasters=['drone','umbra'];
function chooseRaster(key){if(!rasterLayers[key])return;const previous=selectedRaster;selectedRaster=selectedRaster===key?null:key;for(const [id,l] of Object.entries(rasterLayers)){l.setVisible(id===selectedRaster);pressState(id,id===selectedRaster)} hidePopup();renderLegend();
 if(remoteRasters.includes(selectedRaster)){fitActive();notify(selectedRaster==='umbra'?'Umbra: SAR-снимок Джакарты, Индонезия (20.12.2025). Кнопка ⌂ возвращает к району.':'БПЛА: исходный снимок расположен в Мексике. Кнопка ⌂ возвращает к району.')}
 else if(remoteRasters.includes(previous))goHome();
}
function chooseVector(key){if(!vectorLayers[key])return;if(selectedVectors.has(key))selectedVectors.delete(key);else selectedVectors.add(key);vectorLayers[key].setVisible(selectedVectors.has(key));pressState(key,selectedVectors.has(key));hidePopup();renderLegend()}
function pill(key,data,group,click){const b=document.createElement('button');b.type='button';b.className='pill';b.id='btn-'+key;b.textContent=data.name;b.title=data.desc;b.setAttribute('aria-pressed','false');b.addEventListener('click',()=>click(key));$(group).append(b)}
for(const [key,data] of Object.entries(rasterDefs))pill(key,data,'rasterButtons',chooseRaster);
for(const [key,data] of Object.entries(vectorDefs))pill(key,data,'vectorButtons',chooseVector);
const vectorOrder=['geology','polygons','lines','points','boundary'];
async function getJSON(url){const res=await fetch(url);if(!res.ok)throw Error('Не удалось загрузить '+url);return res.json()}
async function init(){
 try{
  rasterMeta=await getJSON('data/rasters.json');
  for(const [key,meta] of Object.entries(rasterMeta)){
   const layer=new ol.layer.Image({source:new ol.source.ImageStatic({url:meta.file,imageExtent:meta.extent,projection:'EPSG:3857'}),visible:false,opacity:settings.rasterOpacity/100,zIndex:5});
   layer.on('prerender',e=>{if(e.context&&'filter' in e.context){e.context.save();e.context.filter='brightness('+settings.brightness+'%) contrast('+settings.contrast+'%)'}});
   layer.on('postrender',e=>{if(e.context&&'filter' in e.context)e.context.restore()});
   layer.getSource().on('imageloaderror',()=>notify('Не удалось загрузить '+rasterDefs[key].name));
   map.addLayer(layer);rasterLayers[key]=layer;
  }
  await Promise.all(vectorOrder.map(async(key,i)=>{
   const data=await getJSON('data/'+key+'.geojson');
   const features=new ol.format.GeoJSON().readFeatures(data,{dataProjection:'EPSG:4326',featureProjection:'EPSG:3857'});
   const src=new ol.source.Vector({features});const layer=new ol.layer.Vector({source:src,visible:selectedVectors.has(key),style:f=>makeStyle(key,f),zIndex:10+i});
   layer.set('layerKey',key);vectorLayers[key]=layer;map.addLayer(layer);pressState(key,selectedVectors.has(key));
   if(key==='boundary')boundaryExtent=src.getExtent();
  }));
  goHome();renderLegend();$('loading').hidden=true;
 }catch(e){$('loading').hidden=true;notify(e.message);console.error(e)}
}
function legendRow(color,label,kind='fill'){
 const div=document.createElement('div');div.className='legend-item';
 const sw=document.createElement('span');sw.className='swatch';
 if(kind==='line'){sw.style.background='transparent';sw.style.height='0';sw.style.border='0';sw.style.borderTop='3px dashed '+color}
 else if(kind==='dot'){sw.style.width='12px';sw.style.height='12px';sw.style.borderRadius='50%';sw.style.background=color}
 else {sw.style.background=color}
 const text=document.createElement('span');text.textContent=label;div.append(sw,text);$('legendBody').append(div);
}
function legendNote(t){let p=document.createElement('p');p.className='legend-note';p.textContent=t;$('legendBody').append(p)}
function renderLegend(){
 $('legendBody').replaceChildren();
 if(selectedRaster){const r=rasterDefs[selectedRaster];legendRow(r.color,r.name+' · '+r.desc);if(selectedRaster==='umbra')legendNote('© Umbra Lab Inc., CC BY 4.0');if(['ndvi','srtm'].includes(selectedRaster))legendNote('Числовая шкала в исходном RGB-файле отсутствует.')}
 if(selectedVectors.has('geology')){legendRow('#eacda9','P2u · Пермские отложения');legendRow('#f8d296','P2u · Пермские отложения');legendRow('#acbf92','Q · Четвертичные отложения');legendNote('Геология: оцифровка исходной карты, согласованная с границей района.')}
 if(selectedVectors.has('boundary'))legendRow(settings.strokeColor,'Граница района','line');
 if(selectedVectors.has('points'))legendRow('#237eaa','Учебные точки','dot');
 if(selectedVectors.has('lines'))legendRow('#6e4caa','Учебные линии','line');
 if(selectedVectors.has('polygons'))legendRow(settings.polygonColor,'Учебные полигоны');
 if(!selectedRaster&&!selectedVectors.size)legendNote('Слои выключены. Выберите нужный слой внизу.');
}
function applySettings(){
 for(const [k,l] of Object.entries(rasterLayers)){l.setOpacity(settings.rasterOpacity/100);l.changed()}
 for(const l of Object.values(vectorLayers))l.changed();
 for(const id of ['rasterOpacity','brightness','contrast','vectorOpacity','outlineWidth']){const out=$('out'+id[0].toUpperCase()+id.slice(1));out.value=settings[id]+(id==='outlineWidth'?' px':'%');}
 renderLegend();map.render();
}
for(const id of ['rasterOpacity','brightness','contrast','vectorOpacity','outlineWidth','polygonColor','strokeColor'])$(id).addEventListener('input',e=>{settings[id]=e.target.type==='range'?Number(e.target.value):e.target.value;applySettings()});
$('basemap').onchange=e=>{osm.setVisible(e.target.value==='osm');sat.setVisible(e.target.value==='sat')};
$('grid').onchange=e=>graticule.setVisible(e.target.checked);
$('reset').onclick=()=>{Object.assign(settings,{rasterOpacity:90,brightness:100,contrast:100,vectorOpacity:60,outlineWidth:2,polygonColor:'#eb8427',strokeColor:'#dc6a13'});for(const id of Object.keys(settings))$(id).value=settings[id];$('grid').checked=false;graticule.setVisible(false);$('basemap').value='osm';osm.setVisible(true);sat.setVisible(false);for(const id of [...selectedVectors])if(!['geology','boundary'].includes(id))chooseVector(id);for(const id of ['geology','boundary'])if(!selectedVectors.has(id))chooseVector(id);if(selectedRaster)chooseRaster(selectedRaster);applySettings();goHome();notify('Настройки сброшены')};
$('clearVectors').onclick=()=>{for(const key of [...selectedVectors])chooseVector(key)};
$('home').onclick=()=>{if(remoteRasters.includes(selectedRaster))chooseRaster(selectedRaster);else goHome()};$('fitLayer').onclick=fitActive;
$('zoomIn').onclick=()=>view.animate({zoom:Math.min(20,view.getZoom()+1),duration:220});$('zoomOut').onclick=()=>view.animate({zoom:Math.max(2,view.getZoom()-1),duration:220});
$('fullscreen').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{notify('Полноэкранный режим недоступен в этом браузере')}};
function collapse(id,button){const x=$(id),b=$(button);x.hidden=!x.hidden;b.textContent=x.hidden?'+':'−';b.setAttribute('aria-expanded',String(!x.hidden))}
$('collapse').onclick=()=>collapse('panelBody','collapse');$('legendToggle').onclick=()=>collapse('legendBody','legendToggle');if(innerWidth<650){collapse('panelBody','collapse');collapse('legendBody','legendToggle')}
function formatCoord(coord){const [lon,lat]=ol.proj.toLonLat(coord);return Math.abs(lat).toFixed(4)+'° '+(lat>=0?'с. ш.':'ю. ш.')+' · '+Math.abs(lon).toFixed(4)+'° '+(lon>=0?'в. д.':'з. д.')}
map.on('pointermove',e=>{$('coords').textContent=formatCoord(e.coordinate);if(!e.dragging)map.getTargetElement().style.cursor=map.hasFeatureAtPixel(e.pixel,{layerFilter:l=>!!l.get('layerKey')})?'pointer':''});
function updateZoom(){$('zoomValue').textContent='Z '+view.getZoom().toFixed(1)}
view.on('change:resolution',updateZoom);updateZoom();
map.on('singleclick',e=>{hidePopup();const features=[];map.forEachFeatureAtPixel(e.pixel,(f,l)=>{if(l&&l.get('layerKey'))features.push([f,l.get('layerKey')])},{hitTolerance:4});
 if(!features.length)return;const [f,k]=features.find(x=>x[1]!=='boundary')||features[0];const p=f.getProperties();const body=$('popupBody');body.replaceChildren();let strong=document.createElement('strong');strong.textContent=p.name||vectorDefs[k].name;body.append(strong);for(const t of [p.code?'Индекс: '+p.code:null,p.type,p.source,formatCoord(e.coordinate)].filter(Boolean)){const x=document.createElement('p');x.textContent=t;body.append(x)};$('popup').hidden=false;overlay.setPosition(e.coordinate)
});
$('closePopup').onclick=hidePopup;
function showDialog(kind){
 const isAbout=kind==='about';$('dialogBackdrop').hidden=false;$('navMap').classList.remove('active');$('navInfo').classList.toggle('active',!isAbout);$('navAbout').classList.toggle('active',isAbout);
 const dataRows=[...Object.entries(rasterDefs).map(([id,d])=>'<div class="data-line"><div><b>'+d.name+'</b><small>'+d.desc+'</small></div><a href="data/'+id+'.tif" download>'+(id==='umbra'?'GeoTIFF (2000 px)':'GeoTIFF')+'</a></div>'),...Object.entries(vectorDefs).map(([id,d])=>'<div class="data-line"><div><b>'+d.name+'</b><small>'+d.desc+'</small></div><a href="data/'+id+'.geojson" download>GeoJSON</a></div>')].join('');
 $('dialogBody').innerHTML=isAbout?'<p class="eyebrow">УЧЕБНЫЙ ГЕОПОРТАЛ</p><h2 id="dialogTitle">О проекте</h2><p>Интерактивная тематическая карта Бакалинского района Республики Башкортостан. Оформление выполнено по шаблону № 7 «Нижняя панель»: синие кнопки для растров, оранжевые — для векторных слоёв.</p><h3>Как пользоваться</h3><p>Выберите растровый слой в нижней части карты. Включайте несколько векторных слоёв одновременно, регулируйте прозрачность, яркость, контраст и контур. Щёлкните по объекту, чтобы увидеть его свойства. Кнопка домика возвращает к району.</p><h3>Источники</h3><ul class="source-list"><li>Пять исходных растров — предоставленные GeoTIFF.</li><li>Геология — векторизация карты Гузелии Галимовой по координатной сетке и цветовым классам; полигоны подогнаны под границу OSM, краевые пробелы заполнены ближайшим классом.</li><li><a href="https://www.openstreetmap.org/relation/398517" target="_blank" rel="noopener">Граница района (OpenStreetMap)</a>.</li><li>Umbra SAR Open Data, Umbra Lab Inc., Джакарта, 20.12.2025. <a href="https://registry.opendata.aws/umbra-open-data/" target="_blank" rel="noopener">Каталог</a> · <a href="https://s3.us-west-2.amazonaws.com/umbra-open-data-catalog/open-data/004c3285-d9a7-46ba-85d8-255b4aea4891/2025-12-20-14-11-49_UMBRA-07/2025-12-20-14-11-49_UMBRA-07_GEC.tif" target="_blank" rel="noopener">Оригинальный GeoTIFF (211 МБ)</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>. Снимок уменьшен для веб-карты; геопривязка сохранена.</li><li>Точки, линии и дополнительные полигоны — условные учебные объекты, созданные внутри границы района.</li></ul><p class="warning">Геология имеет приблизительную точность, особенно в заполненных краевых зонах. БПЛА относится к Мексике, Umbra — к Джакарте (Индонезия). Оба слоя сохранены в реальных координатах.</p><p><a target="_blank" rel="noopener" href="https://ru.wikipedia.org/wiki/Бакалинский_район">Бакалинский район в Википедии</a> · <a target="_blank" rel="noopener" href="https://www.openstreetmap.org/copyright">Лицензия OpenStreetMap</a></p>':'<p class="eyebrow">ДАННЫЕ КАРТЫ</p><h2 id="dialogTitle">Информация о слоях</h2><p>GeoTIFF и векторные GeoJSON доступны для загрузки. Пять пользовательских GeoTIFF сохранены без изменений. Umbra — уменьшенная геопривязанная копия открытого снимка. Растры перепроецированы в Web Mercator для отображения на карте.</p><div class="data-list">'+dataRows+'</div><p class="warning">Исходные NDVI и SRTM — цветные RGB-изображения, а не числовые сетки значений. Их яркость и контраст можно изменять, но точные значения пикселей нельзя интерпретировать как высоты или индекс NDVI.</p>';
 $('closeDialog').focus();
}
function closeDialog(){$('dialogBackdrop').hidden=true;$('navMap').classList.add('active');$('navInfo').classList.remove('active');$('navAbout').classList.remove('active')}
$('navMap').onclick=closeDialog;$('navInfo').onclick=()=>showDialog('info');$('navAbout').onclick=()=>showDialog('about');$('closeDialog').onclick=closeDialog;$('dialogBackdrop').onclick=e=>{if(e.target===$('dialogBackdrop'))closeDialog()};document.addEventListener('keydown',e=>{if(e.key==='Escape'){closeDialog();hidePopup()}});
init();
