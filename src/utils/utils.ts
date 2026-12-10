import ZKNavigationPlugin, { ZoomPanScale } from "@/main";
import { App, Notice, TFile } from "obsidian";
import { ZKNode } from "@/src/view/indexView";
import moment from 'moment';
import mermaid from "mermaid";

// formatting Luhmann style IDs
export async function ID_formatting(id: string, arr: string[], siblingsOrder:string): Promise<string[]> {
    if (/^[0-9]$/.test(id[0])) {
        let numStr = id.match(/\d+/g);
        if (numStr && numStr.length > 0) {
            arr.push(numStr[0].padStart(4, "0"));
            let len = numStr[0].length;
            if (len < id.length) {
                return await ID_formatting(id.slice(len), arr, siblingsOrder);
            } else {
                return arr;
            }
        } else {
            return arr;
        }
    } else if (/^[a-zA-Z]$/.test(id[0])) {
        let letterStr:string;
        if(siblingsOrder === "letter"){
            letterStr = id[0].padStart(5,"0");
        }else{
            letterStr = id[0];
        }        
        arr.push(letterStr)
        if (id.length === 1) {
            return arr;
        } else {
            return await ID_formatting(id.slice(1), arr, siblingsOrder);
        }
    } else {
        if (id.length === 1) {
            return arr;
        } else {
            return await ID_formatting(id.slice(1), arr, siblingsOrder);
        }
    }
}

// translating different ID fields(filename/attribute/prefix of filename) into standard ZKNode array
export async function mainNoteInit(app:App, plugin:ZKNavigationPlugin){

    let mainNoteFiles:TFile[] = app.vault.getFiles();

    if(plugin.settings.MainNoteExt == 'md'){
        mainNoteFiles = mainNoteFiles.filter(file=>file.extension == "md");
    }

    //clear our folder field
    if(plugin.settings.FolderOfMainNotes !== "" ){
        plugin.settings.FolderList.push(plugin.settings.FolderOfMainNotes);
        plugin.settings.FolderOfMainNotes = "";
    }

    if(plugin.settings.FolderList.length > 0){

        let validFolders = [...new Set(plugin.settings.FolderList)].filter(folder => folder !== "");

        let tempMainNoteFiles:TFile[] = [];

        for(let i=0;i<validFolders.length;i++){

            if(validFolders[i] === '/'){
                tempMainNoteFiles.push(...mainNoteFiles.filter(file => file.parent && file.parent.name === ""))

            }else{
                tempMainNoteFiles.push(...mainNoteFiles.filter(
                    file => {
                        return file.path.replace(file.name, "").startsWith(validFolders[i] + '/');
                    }))
            }
        }
        mainNoteFiles = uniqueByTFile(tempMainNoteFiles);
    }

    if (plugin.settings.TagOfMainNotes !== '') {
        
        let mdMainNote:TFile[] = [];
        let otherMainNote:TFile[]=[];

        if(plugin.settings.MainNoteExt == 'all'){
            otherMainNote =  mainNoteFiles.filter( file => file.extension !== "md");
        }
        
        mdMainNote = mainNoteFiles.filter(
            file => file.extension == 'md' && getfileTags(app, file).includes(plugin.settings.TagOfMainNotes)
        )
        mainNoteFiles = mdMainNote.concat(otherMainNote);
    }

    plugin.MainNotes = [];

    for (let note of mainNoteFiles) {
        let IDArr: string[] = [];

        let node: ZKNode = {
            ID: '',
            IDArr: IDArr,
            IDStr: '',
            position: 0,
            file: note,
            title: '',
            displayText: '',
            ctime: 0,
            randomId: random(16),
            nodeSons:1,
            startY:0,
            height:0,
            isRoot: false,
            fixWidth: 0,
            branchName: "",
            gitNodePos: 0,
        }

        let nodeCache = app.metadataCache.getFileCache(note);

        switch (plugin.settings.IDFieldOption) {
            case "1":
                node.ID = note.basename;

                node.IDArr = await ID_formatting(node.ID, node.IDArr, plugin.settings.siblingsOrder);

                node.IDStr = IDArr.toString();

                if (nodeCache !== null && node.file.extension == 'md') {
                    if (typeof nodeCache.frontmatter !== 'undefined' && plugin.settings.TitleField !== "") {
                        
                        let title = nodeCache.frontmatter[plugin.settings.TitleField]?.toString();
                        if (typeof title == "string" && title.length > 0) {
                            node.title = title;
                        }
                    }
                }

                break;
            case "2":
                if(node.file.extension == 'md'){
                    if (nodeCache !== null) {
                        if (typeof nodeCache.frontmatter !== 'undefined' && plugin.settings.IDField !== "") {
                            let id = nodeCache.frontmatter[plugin.settings.IDField];
                            if(Array.isArray(id)){
                                if (id[0] === null) {
                                    continue;
                                }
                                node.ID = id[0].toString();
                                node.IDArr = await ID_formatting(node.ID, node.IDArr, plugin.settings.siblingsOrder);
                                node.IDStr = node.IDArr.toString();
                                node.title = note.basename;
                            }else if (typeof id == "string") {
                                node.ID = id;
                                node.IDArr = await ID_formatting(node.ID, node.IDArr, plugin.settings.siblingsOrder);
                                node.IDStr = node.IDArr.toString();
                                node.title = note.basename;
                            }else if(typeof id == 'number'){
                                node.ID = id.toString();
                                node.IDArr = await ID_formatting(node.ID, node.IDArr, plugin.settings.siblingsOrder);
                                node.IDStr = node.IDArr.toString();
                                node.title = note.basename;
                            }
                        }
                    }
                    if (node.ID == '') {
                        continue;
                    }
                }
                break;
            case "3":
                let temLen:number = 1;
                if(plugin.settings.Separator === "other"){
                    node.ID = note.basename.split(plugin.settings.OtherSeparator)[0];
                    temLen = plugin.settings.OtherSeparator.length;
                }else{
                    node.ID = note.basename.split(plugin.settings.Separator)[0];
                }
                node.IDArr = await ID_formatting(node.ID, node.IDArr, plugin.settings.siblingsOrder);
                node.IDStr = IDArr.toString();
                if (node.ID.length < note.basename.length - 1) {
                    node.title = note.basename.substring(node.ID.length + temLen);
                }
                break;
            default:
            // do nothing
        }
        
        if (plugin.settings.CustomCreatedTime.length > 0 && node.file.extension == 'md') {
            
           let ctime = nodeCache?.frontmatter?.[plugin.settings.CustomCreatedTime];

           if(ctime){
                let time = moment(ctime);
                if(time.isValid()){
                    node.ctime = time.valueOf();
                }
           }            
        }

        if(node.ctime === 0){         
            node.ctime = node.file.stat.ctime         
        }

        plugin.MainNotes.push(node);
    }

    plugin.MainNotes = plugin.MainNotes.filter(n=>n.IDArr.length > 0);

    if(plugin.settings.multiIDToggle == true && plugin.settings.multiIDField != ''){
        
        let duplicateNodes:ZKNode[] = [];

        for (let i = 0; i < plugin.MainNotes.length; i++) {
            let node = plugin.MainNotes[i];
            if(node.file.extension == 'md'){
                let fm = app.metadataCache.getFileCache(node.file)?.frontmatter;
                if(fm){
                    let IDs = fm[plugin.settings.multiIDField];
                    if(Array.isArray(IDs)){
                        for(let j = 0; j < IDs.length; j++){
                            if (IDs[j] === null) {
                                continue;
                            }
                            let nodeDup =  Object.assign({}, node);
                            nodeDup.ID = IDs[j].toString();
                            nodeDup.IDArr = await ID_formatting(nodeDup.ID, [], plugin.settings.siblingsOrder);
                            nodeDup.IDStr = nodeDup.IDArr.toString();
                            nodeDup.randomId = random(16);
                            duplicateNodes.push(nodeDup)
                        }
                    }else if(typeof IDs == "string"){
                        let nodeDup =  Object.assign({}, node);
                        nodeDup.ID = IDs;
                        nodeDup.IDArr = await ID_formatting(nodeDup.ID, [], plugin.settings.siblingsOrder);
                        nodeDup.IDStr = nodeDup.IDArr.toString();
                        nodeDup.randomId = random(16);
                        duplicateNodes.push(nodeDup)
                    }
                }
            }
        }
        if(duplicateNodes.length > 0){
            plugin.MainNotes.push(...duplicateNodes);
            plugin.MainNotes = uniqueByZKNote(plugin.MainNotes);
        }
    }

    plugin.MainNotes.sort((a, b) => a.IDStr.localeCompare(b.IDStr));

    for (let i = 0; i < plugin.MainNotes.length; i++) {
        let node = plugin.MainNotes[i];
        node.position = i;
        if(!plugin.MainNotes.find(n=>n.IDArr.toString() == node.IDArr.slice(0,-1).toString())){
            node.isRoot = true;
        }
        
        switch (plugin.settings.NodeText) {
            case "id":
                node.displayText = node.ID;
                break;
            case "title":
                if (node.title == "") {
                    node.displayText = node.ID;
                } else {
                    node.displayText = node.title;
                }
                break;
            case "both":
                node.displayText = `${node.ID}: ${node.title}`;
                break;
            default:
            //do nothing
        }
    }
}

export const random = (e: number) => {
	let t = [];
	for (let n = 0; n < e; n++) {
		t.push((16 * Math.random() | 0).toString(16));
	}
	return t.join("");
};


function uniqueByZKNote(arr: ZKNode[]) {
    const map = new Map();
    const result = [];
    for (const item of arr) {
      const compoundKey = item.ID + '_' + item.file.path;
      if (!map.has(compoundKey)) {
        map.set(compoundKey, true);
        result.push(item);
      }
    }
    return result;
}

function uniqueByTFile(arr: TFile[]) {
    const map = new Map();
    const result = [];
    for (const item of arr) {
      const compoundKey = item.path;
      if (!map.has(compoundKey)) {
        map.set(compoundKey, true);
        result.push(item);
      }
    }
    return result;
}


export function displayWidth(str:string){
    let length = 0;
    for (let i = 0; i < str.length; i++) {
        const charCode = str.charCodeAt(i);
        length += charCode >= 0 && charCode <= 128 ? 1 : 2;
    }
    return length;
}

export async function addSvgPanZoom(
    zkGraph:HTMLDivElement, 
    indexMermaidDiv: HTMLElement, 
    i:number, 
    plugin:ZKNavigationPlugin, 
    mermaidStr:string, height:number){
    
    let { svg } = await mermaid.render(`${zkGraph.id}-svg`, mermaidStr);

    const svgElement = new DOMParser().parseFromString(svg, "image/svg+xml").documentElement;
    
    zkGraph.appendChild(svgElement);
    
    if(plugin.settings.graphType === "roadmap"){
        zkGraph.children[0].removeAttribute('style');
    }
        
    zkGraph.children[0].addClass("zk-full-width");

    zkGraph.children[0].setAttr('height', `${height}px`); 
    
    indexMermaidDiv.appendChild(zkGraph);

    const svgPanZoom = require("svg-pan-zoom");
            
    let panZoomTiger = await svgPanZoom(`#${zkGraph.id}-svg`, {
        zoomEnabled: true,
        controlIconsEnabled: false,
        fit: true,                    
        center: true,
        minZoom: 0.001,
        maxZoom: 1000,
        dblClickZoomEnabled: false,
        zoomScaleSensitivity: 0.2,
        
        onZoom: async () => {                        
            plugin.settings.zoomPanScaleArr[i].zoomScale = panZoomTiger.getZoom();

        },
        onPan: async ()=> {
            plugin.settings.zoomPanScaleArr[i].pan = panZoomTiger.getPan();
            
        }
    })

    const touchSvg = document.getElementById(`${zkGraph.id}-svg`);

    if(touchSvg !== null){
        let startDistance:number = 0;
        let scale = panZoomTiger.getZoom();
        let lastScale = scale;

        touchSvg.addEventListener('touchstart', (event)=>{
            if(event.touches.length === 2){
                let touch1 = event.touches[0];
                let touch2 = event.touches[1];
                startDistance = Math.hypot(touch2.clientX - touch1.clientX, touch2.clientY - touch1.clientY);
            }
        })

        touchSvg.addEventListener('touchmove', (event)=>{
            if(event.touches.length === 2){
                let touch1 = event.touches[0];
                let touch2 = event.touches[1];
                let currentDistance = Math.hypot(touch2.clientX - touch1.clientX, touch2.clientY - touch1.clientY);               
                let newScale = currentDistance / startDistance;
                scale = scale * newScale / lastScale;
                panZoomTiger.zoom(scale);
            }
        })
    }

    if(typeof plugin.settings.zoomPanScaleArr[i] === 'undefined'){
        
        const setSvg = document.getElementById(`${zkGraph.id}-svg`);
                
        if(setSvg !== null){
            let a = setSvg.children[0].getAttr("style");
            if(a){                
                let b = a.match(/\d([^\,]+)\d/g)                
                if(b !== null && Number(b[0]) > 1){
                    panZoomTiger.zoom(1/Number(b[0]))
                }                        
            }
            let zoomPanScale: ZoomPanScale = {
                graphID: zkGraph.id,
                zoomScale: panZoomTiger.getZoom(),
                pan: panZoomTiger.getPan(),
            };

            plugin.settings.zoomPanScaleArr.push(zoomPanScale);
        }

    }else{
        panZoomTiger.zoom(plugin.settings.zoomPanScaleArr[i].zoomScale);  
        panZoomTiger.pan(plugin.settings.zoomPanScaleArr[i].pan); 
                
    }  
}

function getfileTags(app:App, file:TFile){
    let fileTags:string[] = [];
    let fmTags = app.metadataCache.getFileCache(file)?.frontmatter?.tags;
    	if(fmTags){
		if(Array.isArray(fmTags)){
		
			for(let tag of fmTags){
				splitNestedTags("#" + tag, fileTags);
			}
			
		}else if(typeof fmTags == "string"){
			splitNestedTags("#" + fmTags, fileTags);			
		}else{
		}
	}

    let tags = app.metadataCache.getFileCache(file)?.tags
	
	if(tags && Array.isArray(tags)){

		for(let tag of tags){
			splitNestedTags(tag.tag, fileTags);
		}
	}

    return fileTags;
}

function splitNestedTags(nestTag:string, arr:string[]){
	let words = nestTag.split("/");
	let tagStr = "";
	for(let word of words){
		tagStr = tagStr.concat(word);
		arr.push(tagStr);
		tagStr = tagStr.concat("/");
	}
	return arr
}