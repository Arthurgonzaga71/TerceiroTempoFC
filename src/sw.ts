/// <reference lib="webworker" />
import{precacheAndRoute}from'workbox-precaching'
declare const self:ServiceWorkerGlobalScope
precacheAndRoute(self.__WB_MANIFEST)
self.addEventListener('push',event=>{let payload={title:'Terceiro Tempo',body:'Há uma novidade no seu ranking.',url:'/rankings'};try{if(event.data)payload={...payload,...event.data.json()}}catch{payload.body=event.data?.text()||payload.body}event.waitUntil(self.registration.showNotification(payload.title,{body:payload.body,icon:'/terceiro-tempo-192.png',badge:'/terceiro-tempo-192.png',tag:'rankball-ranking',data:{url:payload.url}}))})
self.addEventListener('notificationclick',event=>{event.notification.close();const url=new URL(event.notification.data?.url||'/',self.location.origin).href;event.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(clients=>{for(const client of clients)if('focus'in client){client.navigate(url);return client.focus()}return self.clients.openWindow(url)}))})
