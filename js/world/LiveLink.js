export function liveId(){
  return Array.from(crypto.getRandomValues(new Uint32Array(3)),value=>value.toString(36)).join("-");
}

export class LiveLink {
  constructor(room,receive,peerStatus=()=>{}){
    this.receive=receive;
    this.peerStatus=peerStatus;
    if(room && typeof BroadcastChannel==="function"){
      this.local=new BroadcastChannel("wanjian-stage:"+room);
      this.local.onmessage=event=>receive(event.data);
    }
    window.addEventListener("pagehide",event=>{
      if(event.persisted)return;
      const {local,peer}=this;
      this.local=null;
      this.wire=null;
      this.peer=null;
      local?.close();
      peer?.close();
    });
  }
  send(message){
    this.local?.postMessage(message);
    if(this.wire?.readyState==="open")this.wire.send(JSON.stringify(message));
  }
  newPeer(){
    this.peer?.close();
    this.wire=null;
    const peer=new RTCPeerConnection({iceServers:[]});
    this.peer=peer;
    peer.onconnectionstatechange=()=>{
      if(this.peer===peer)this.peerStatus(peer.connectionState);
    };
    return peer;
  }
  useWire(wire){
    this.wire=wire;
    wire.onopen=()=>{if(this.wire===wire)this.peerStatus("connected");};
    wire.onmessage=event=>{
      if(this.wire!==wire || typeof event.data!=="string")return;
      let message;
      try{message=JSON.parse(event.data);}catch{return;}
      this.receive(message);
    };
    wire.onclose=()=>{if(this.wire===wire)this.peerStatus("disconnected");};
  }
  async localCode(peer,description){
    await peer.setLocalDescription(description);
    if(peer.iceGatheringState!=="complete"){
      await new Promise(resolve=>{
        const finish=()=>{
          clearTimeout(timer);
          peer.removeEventListener("icegatheringstatechange",ready);
          resolve();
        };
        const ready=()=>{if(peer.iceGatheringState==="complete")finish();};
        const timer=setTimeout(finish,4500);
        peer.addEventListener("icegatheringstatechange",ready);
        ready();
      });
    }
    return JSON.stringify(peer.localDescription);
  }
  async offer(){
    const peer=this.newPeer();
    this.useWire(peer.createDataChannel("wanjian-live"));
    return this.localCode(peer,await peer.createOffer());
  }
  async answer(code){
    const offer=JSON.parse(code);
    if(offer.type!=="offer")throw new Error("需要邀请口令");
    const peer=this.newPeer();
    peer.ondatachannel=event=>this.useWire(event.channel);
    await peer.setRemoteDescription(offer);
    return this.localCode(peer,await peer.createAnswer());
  }
  async connect(code){
    const answer=JSON.parse(code);
    if(answer.type!=="answer" || !this.peer)throw new Error("需要对应的应答口令");
    await this.peer.setRemoteDescription(answer);
  }
}
