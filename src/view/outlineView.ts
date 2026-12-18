import ZKNavigationPlugin from "@/main";
import { App, debounce, ExtraButtonComponent, FileView, IconName, ItemView, SliderComponent, TFile, WorkspaceLeaf } from "obsidian"
import { t } from "@/src/lang/helper"
import { ZK_NAVIGATION, ZKNode } from "./indexView";

export const ZK_OUTLINE_TYPE: string = "zk-outline-type"
export const ZK_OUTLINE_VIEW: string = t("list tree")

export class ZKOutlineView extends ItemView {

    plugin:ZKNavigationPlugin;
    maxLength:number = 0;
    minLength:number = 0;
    defautLength:number = 0;
    currentFilePath:string = "";

    constructor(app:App, leaf: WorkspaceLeaf, plugin: ZKNavigationPlugin) {
        super(leaf);
        this.plugin = plugin;
        this.app = app;
    }

    getViewType(): string {
        return ZK_OUTLINE_TYPE;
    }
    getDisplayText(): string {
        return ZK_OUTLINE_VIEW;
    }

    getIcon(): IconName {
        return "list-tree"
    }

    onload() {
        
        const refresh = debounce(this.refreshOutlineView, 300, true);

        this.registerEvent(this.app.workspace.on("zk-navigation:refresh-outline-view",  refresh));

        this.registerEvent(this.app.workspace.on("active-leaf-change", async(leaf)=>{  
            if(!leaf) return;
            const view =  leaf.view
            if (!(view instanceof FileView) || !(view.file instanceof TFile)) return;
            this.currentFilePath =  view.file.path;
            await this.highligtNode();
        }));

    }

    async onOpen() {
        await this.refreshOutlineView()

    }

    refreshOutlineView = async ()=>{
        
        let { containerEl } = this;
        containerEl.empty();
        const headerDiv = containerEl.createDiv("nav-header").createDiv("nav-buttons-container");
        this.plugin.tableArr.sort((a, b) => a.IDStr.localeCompare(b.IDStr));
        this.maxLength =  Math.max(...this.plugin.tableArr.map(n=>n.IDArr.length));
        this.minLength =  Math.min(...this.plugin.tableArr.map(n=>n.IDArr.length));
        this.defautLength = this.plugin.settings.outlineLayer;

        const slider = new SliderComponent(headerDiv);

        let maxLayer = this.maxLength - this.minLength + 1;
        if(this.defautLength > maxLayer){
            this.defautLength = maxLayer;
        }

        slider.setLimits(1,maxLayer,1)
        .setDynamicTooltip()
        .setValue(this.defautLength)
        .onChange(async (value)=>{
            this.plugin.settings.outlineLayer = value;
            await this.plugin.saveData(this.plugin.settings)
            this.app.workspace.trigger("zk-navigation:refresh-outline-view"); 
        })
        
        const outlineViewDiv = this.containerEl.createDiv("view-content node-insert-event");
        outlineViewDiv.id = "view-content"
        await this.createListTree(this.plugin.tableArr[0],outlineViewDiv)
        await this.highligtNode();
        
    }
    
    async createListTree(item:ZKNode, itemEl:HTMLElement){
        
        let children = this.plugin.tableArr.filter(n=>n.IDArr.length === item.IDArr.length + 1 && n.IDStr.startsWith(item.IDStr) && n.ID.startsWith(item.ID))

        let treeItem = itemEl.createDiv("tree-item");
        let treeItemSelf = treeItem.createDiv("tree-item-self is-clickable");
        treeItemSelf.id = item.file.path;

        treeItemSelf.addEventListener(`mouseover`, (event: MouseEvent) => {
            this.app.workspace.trigger(`hover-link`, {
                event,
                source: ZK_NAVIGATION,
                hoverParent: this,
                linktext: "",
                targetEl: treeItemSelf,
                sourcePath: item.file.path,
            })
        });

        treeItemSelf.addEventListener("click", async (event: MouseEvent) => {            
            if(event.ctrlKey){
                await this.app.workspace.openLinkText("", item.file.path, 'tab');
            }else if(event.shiftKey){
                this.plugin.settings.lastRetrival =  {
                    type: 'main',
                    ID: item.ID,
                    displayText: item.displayText,
                    filePath: item.file.path,
                    openTime: '',
                }
                await this.plugin.clearShowingSettings();
                this.plugin.RefreshIndexViewFlag = true;
                await this.plugin.openIndexView();
            }else if(event.altKey){
                
                this.plugin.retrivalforLocaLgraph = {
                    type: '1',
                    ID: item.ID,
                    IDStr: item.IDStr,
                    filePath: item.file.path,

                }; 
                await this.plugin.openGraphView();
            }else{
                await this.app.workspace.openLinkText("", item.file.path);
            }
        })


        const treeItemChildren = treeItem.createDiv("tree-item-children");
        let treeIteminner = treeItemSelf.createDiv("tree-item-inner");
        treeIteminner.setText(`${item.displayText}`);

        if(children.length > 0){
            let treeItemIcon = treeItemSelf.createDiv("tree-item-icon collapse-icon");
            let icon = new ExtraButtonComponent(treeItemIcon);
            icon.setIcon("right-triangle");
            treeItemIcon.addEventListener("click", (event: MouseEvent) => {

                if(treeItemIcon.hasClass("is-collapsed")){
                    treeItemIcon.removeClass("is-collapsed");
                    treeItemChildren.removeClass("zk-hidden");
                }else{
                    treeItemIcon.addClass("is-collapsed");
                    treeItemChildren.addClass("zk-hidden");
                }
                
                event.stopPropagation();
            })

            if(item.IDArr.length - this.minLength + 1 >= this.defautLength ){
                treeItemIcon.addClass("is-collapsed")
                treeItemChildren.addClass("zk-hidden");
            }

            for(let i=0;i<children.length;i++){
                
                await this.createListTree(children[i], treeItemChildren)
            }
        }

    }
    
    async highligtNode(){

        let nodeArr =  this.containerEl.getElementsByClassName("tree-item-self");
        
        let targetNode = this.plugin.tableArr.find(n=>n.file.path === this.currentFilePath);

        if(targetNode){
            for(let node of nodeArr){
            
                let tableNode = this.plugin.tableArr.find(n=>n.file.path === node.id);

                if(tableNode){
                    if((targetNode.IDStr.startsWith(tableNode.IDStr) && targetNode.ID.startsWith(tableNode.ID)) || 
                    (tableNode.IDStr.startsWith(targetNode.IDStr) && tableNode.ID.startsWith(targetNode.ID))){
                        let parentElement = node.parentElement;
                        if(parentElement){
                            let icons = parentElement.getElementsByClassName("tree-item-icon");
                            for(let icon of icons){
                                icon.removeClass("is-collapsed");
                            }
                            let children = parentElement.getElementsByClassName("tree-item-children");
                            for(let child of children){
                                child.removeClass("zk-hidden");
                            }
                        }
                    }else{
                        if(tableNode.IDArr.length - this.minLength + 1 >= this.defautLength ){
                            let parentElement = node.parentElement;
                            if(parentElement){
                                let icons = parentElement.getElementsByClassName("tree-item-icon");
                                for(let icon of icons){
                                    icon.addClass("is-collapsed");
                                }
                                let children = parentElement.getElementsByClassName("tree-item-children");
                                for(let child of children){
                                    child.addClass("zk-hidden");
                                }
                            }
                        }   
                    }

                }
            }
        }
        

        for(let node of nodeArr){
            node.removeClass("zk-item-highlight");
            if(node.id == this.currentFilePath){
                node.addClass("zk-item-highlight");
                node.scrollIntoView({behavior:'smooth',block:'center'});
            }
           
        }   


    }
}