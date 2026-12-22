const { contextBridge, ipcRenderer } = require('electron');

const call = (channel) => (...args) => ipcRenderer.invoke(channel, ...args);

contextBridge.exposeInMainWorld('api', {
  loadStore: call('store:load'),
  saveStore: call('store:save'),
  listReferate: call('referat:list'),
  saveReferat: call('referat:save'),
  deleteReferat: call('referat:delete'),
  savePdf: call('pdf:save'),
  savePdfAs: call('pdf:save-as'),
  saveDocx: call('docx:save'),
  openPdf: call('pdf:open'),
  pickFolder: call('folder:pick'),
  defaultFolder: call('folder:default'),
  addImage: call('image:add'),
  readImage: call('image:read'),
  takeDraft: call('draft:take'),
  confirm: call('dialog:confirm'),
  loadPlaces: call('places:load'),
  loadZones: call('zones:load'),
  pickMap: call('map:pick'),
  getMap: call('map:get'),
});
