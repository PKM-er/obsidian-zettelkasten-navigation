import ZKNavigationPlugin, { FoldNode, Retrival } from "@/main";
import { App, ButtonComponent, DropdownComponent, ExtraButtonComponent, HeadingCache, ItemView, Menu, Notice, TFile, WorkspaceLeaf, debounce, setTooltip } from "obsidian";
import { t } from "@/src/lang/helper";
import { indexFuzzyModal, indexModal } from "@/src/modal/indexModal";
import { mainNoteFuzzyModal, mainNoteModal } from "@/src/modal/mainNoteModal";
import { addSvgPanZoom, displayWidth, mainNoteInit, random } from "@/src/utils/utils";
import moment from 'moment';

export const ZK_INDEX_TYPE: string = "zk-index-type";
export const ZK_INDEX_VIEW: string = t("zk-index-graph");
export const ZK_NAVIGATION: string = "zk-navigation";

export interface ZKNode {
    ID: string;
    IDArr: string[];
    IDStr: string;
    position: number;
    file: TFile;
    title: string;
    displayText: string;
    ctime: number;
    randomId: string;
    nodeSons: number; //used for caculating card position when export to canvas
    startY: number; //used for caculating card position when export to canvas
    height: number; //used for caculating card position when export to canvas
    isRoot: boolean;
    fixWidth: number; // used for setting the same width for siblings
    branchName: string; // for generating gitGraph
    gitNodePos: number; // for keeping node's position in gitBranch
}

interface BrancAllhNodes{
    branchTab: number;
    branchNodes: ZKNode[];
}

interface PlayStates{
    current: number;
    total: number;
    nodeGArr: Element[];
    lines: Element[];
    labels: Element[];
}

export interface GitBranch{
    branchName: string;
    branchPoint: ZKNode;
    nodes: ZKNode[];
    currentPos: number
    order: number;
    positionX: number;
    active: boolean;
}

interface AllGitBranch{    
    branchTab: number;
    gitBranches: GitBranch[];
    indexNode: ZKNode;
}

export class ZKIndexView extends ItemView {

    plugin: ZKNavigationPlugin;
    branchAllNodes: BrancAllhNodes[] = [];
    app:App;

    playStatus: PlayStates = {
        current:0,
        total:0,
        nodeGArr:[],
        lines:[],
        labels:[]
    };

    gitBranches: GitBranch[] = [];
    order: number = 0;
    result: GitBranch[] = [];
    allGitBranch: AllGitBranch[] = [];
    fileContent: string ='';

    constructor(app:App, leaf: WorkspaceLeaf, plugin: ZKNavigationPlugin) {
        super(leaf);
        this.plugin = plugin;
        this.app = app;
    }

    getViewType(): string {
        return ZK_INDEX_TYPE;
    }
    getDisplayText(): string {
        return ZK_INDEX_VIEW;
    }

    getIcon(): string {
        return "ghost";
    }
    
    onResize(){

        if(this.app.workspace.getLeavesOfType(ZK_INDEX_TYPE).length > 0 && this.containerEl.offsetHeight !== 0){
            
            if (this.plugin.indexViewOffsetHeight !== this.containerEl.offsetHeight ||
                this.plugin.indexViewOffsetWidth !== this.containerEl.offsetWidth){
                this.app.workspace.trigger("zk-navigation:refresh-index-graph");

            }       
        }
    }

    async IndexViewInterfaceInit() {
        let { containerEl } = this;
        containerEl.empty();
        containerEl.addClass("zk-view-content");

        const toolbarDiv = containerEl.createDiv("zk-index-toolbar");

        const indexMermaidDiv = containerEl.createDiv("zk-index-mermaid-container");
        indexMermaidDiv.id = "zk-index-mermaid-container";

        indexMermaidDiv.empty();

        if(this.plugin.settings.MainNoteButton == true){

            const mainNoteButtonDiv = toolbarDiv.createDiv("zk-index-toolbar-block");
            const mainNoteButton = new ButtonComponent(mainNoteButtonDiv).setClass("zk-index-toolbar-button");
            mainNoteButton.setButtonText(this.plugin.settings.MainNoteButtonText);
            mainNoteButton.setCta();
            mainNoteButton.onClick(() => {
                if (this.plugin.settings.MainNoteSuggestMode === "IDOrder") {
                    new mainNoteModal(this.app, this.plugin, this.plugin.MainNotes, async (selectZKNode) =>{
                        this.plugin.settings.lastRetrival = {
                            type: 'main',
                            ID: selectZKNode.ID,
                            displayText: selectZKNode.displayText,
                            filePath: selectZKNode.file.path,
                            openTime: moment().format("YYYY-MM-DD HH:mm:ss"),
                        
                        }
                        await this.plugin.clearShowingSettings();
                        this.app.workspace.trigger("zk-navigation:refresh-index-graph");
                    }).open();
                }else {
                    new mainNoteFuzzyModal(this.app, this.plugin, this.plugin.MainNotes, async (selectZKNode) =>{
                        this.plugin.settings.lastRetrival = {
                            type: 'main',
                            ID: selectZKNode.ID,
                            displayText: selectZKNode.displayText,
                            filePath: selectZKNode.file.path,
                            openTime: moment().format("YYYY-MM-DD HH:mm:ss"),
                        
                        }
                        await this.plugin.clearShowingSettings();
                        this.app.workspace.trigger("zk-navigation:refresh-index-graph");
                    }).open()
                }
            })
            
        }

        if(this.plugin.settings.IndexButton == true){
            
            const indexButtonDiv = toolbarDiv.createDiv("zk-index-toolbar-block");
            const indexButton = new ButtonComponent(indexButtonDiv).setClass("zk-index-toolbar-button");
            indexButton.setButtonText(this.plugin.settings.IndexButtonText);
            indexButton.setCta();
            indexButton.onClick(() => {
                if (this.plugin.settings.SuggestMode === "keywordOrder") {
                    new indexModal(this.app, this.plugin, this.plugin.MainNotes, async (index) => {
                        this.plugin.settings.lastRetrival = {
                            type: 'index',
                            ID: '',
                            displayText: index.keyword,
                            filePath: index.path,
                            openTime: moment().format("YYYY-MM-DD HH:mm:ss"),
                        
                        }
                        await this.plugin.clearShowingSettings();
                        this.app.workspace.trigger("zk-navigation:refresh-index-graph");
                    }).open();
                } else {
                    new indexFuzzyModal(this.app, this.plugin, this.plugin.MainNotes, async (index) => {
                        this.plugin.settings.lastRetrival = {
                            type: 'index',
                            ID: '',
                            displayText: index.keyword,
                            filePath: index.path,
                            openTime: moment().format("YYYY-MM-DD HH:mm:ss"),
                        
                        }
                        await this.plugin.clearShowingSettings();
                        this.app.workspace.trigger("zk-navigation:refresh-index-graph");
                    }).open();
                }
            });
            
        }

        const startingDiv = toolbarDiv.createDiv("zk-index-toolbar-block");

        startingDiv.createEl("b", { text: t("Display from : ") });

        const startPoint = new DropdownComponent(startingDiv);
        startPoint
            .addOption("index", t("index"))
            .addOption("parent", t("parent"))
            .addOption("root", t("root"))
            .setValue(this.plugin.settings.StartingPoint)
            .onChange(async (StartPoint) => {
                this.plugin.settings.StartingPoint = StartPoint;
                await this.plugin.clearShowingSettings(this.plugin.settings.BranchTab);
                this.app.workspace.trigger("zk-navigation:refresh-index-graph");
            });

        const displayLevelDiv = toolbarDiv.createDiv("zk-index-toolbar-block");

        displayLevelDiv.createEl("b", { text: t("To : ") });
        const displayLevel = new DropdownComponent(displayLevelDiv);
        displayLevel
            .addOption("next", t("next"))
            .addOption("end", t("end"))
            .setValue(this.plugin.settings.DisplayLevel)
            .onChange(async (DisplayLevel) => {
                this.plugin.settings.DisplayLevel = DisplayLevel;
                await this.plugin.clearShowingSettings(this.plugin.settings.BranchTab);
                this.app.workspace.trigger("zk-navigation:refresh-index-graph");
            });

        const nodeTextDiv = toolbarDiv.createDiv("zk-index-toolbar-block");

        nodeTextDiv.createEl("b", { text: t("Text : ") });
        const nodeText = new DropdownComponent(nodeTextDiv);
        nodeText
            .addOption("id", t("id"))
            .addOption("title", t("title"))
            .addOption("both", t("both"))
            .setValue(this.plugin.settings.NodeText)
            .onChange((NodeText) => {
                this.plugin.settings.NodeText = NodeText;
                this.app.workspace.trigger("zk-navigation:refresh-index-graph");
                this.app.workspace.trigger("zk-navigation:refresh-local-graph");
            });
        
        const graphTypeDiv = toolbarDiv.createDiv("zk-index-toolbar-block");
        graphTypeDiv.createEl("b", {text: t("style : ")});
        const graphType = new DropdownComponent(graphTypeDiv);
        graphType
            .addOption("structure", t("structure"))
            .addOption("roadmap",t("roadmap"))
            .setValue(this.plugin.settings.graphType)
            .onChange(async (graphType)=>{
                this.plugin.settings.graphType = graphType;
                await this.plugin.clearShowingSettings(this.plugin.settings.BranchTab);   
                this.app.workspace.trigger("zk-navigation:refresh-index-graph");
                this.app.workspace.trigger("zk-navigation:refresh-local-graph");
            })

        await this.refreshBranchMermaid();  
    }

    async onload() {

        this.registerEvent(this.app.workspace.on("active-leaf-change", async(leaf)=>{ 
            
            if(leaf?.view.getViewType() == ZK_INDEX_TYPE){
                if(this.plugin.RefreshIndexViewFlag === true){ 
                    await this.IndexViewInterfaceInit();
                }
            }             
        }));

        this.registerEvent(this.app.vault.on("rename", async ()=>{
            this.plugin.RefreshIndexViewFlag = true; 
        }));

        this.registerEvent(this.app.vault.on("create", async ()=>{
            this.plugin.RefreshIndexViewFlag = true; 
        }));

        this.registerEvent(this.app.vault.on("delete", async ()=>{
            this.plugin.RefreshIndexViewFlag = true;
        }));      
        
        this.registerEvent(this.app.metadataCache.on("changed", async()=>{  
            this.plugin.RefreshIndexViewFlag = true;
        }));

        this.registerEvent(this.app.metadataCache.on("deleted", async()=>{
            this.plugin.RefreshIndexViewFlag = true;
        }));

        const refresh = debounce(this.refreshIndexLayout, 300, true);
        this.registerEvent(this.app.workspace.on("zk-navigation:refresh-index-graph", refresh));
    }

    async onOpen() {
        
        if(this.app.workspace.layoutReady){

            await this.refreshIndexLayout();
        }else{
            this.app.workspace.onLayoutReady(async ()=>{
                
                await this.refreshIndexLayout();
                
            });
        } 
    }

    refreshIndexLayout = async() => {

        await this.IndexViewInterfaceInit();

    }

    async refreshBranchMermaid() {
        
        this.plugin.RefreshIndexViewFlag = false;
        const indexMermaidDiv = document.getElementById("zk-index-mermaid-container");

        if(!indexMermaidDiv) return;

        await mainNoteInit(this.app, this.plugin);

        indexMermaidDiv.empty(); 

        let branchEntranceNodeArr:ZKNode[] = [];
        let indexFile:any;

        const graphTopContainer = indexMermaidDiv.createDiv("zk-graph-top");

        const indexLinkDiv = graphTopContainer.createDiv("zk-index-link");
        indexLinkDiv.empty();
        
        if(this.plugin.settings.BranchToolbra == true){
            const toolButtonsDiv = graphTopContainer.createDiv("zk-tool-buttons"); 
            toolButtonsDiv.empty();
            if(this.plugin.settings.settingIcon == true){
                const settingBtn = new ExtraButtonComponent(toolButtonsDiv);
                settingBtn.setIcon("settings").setTooltip(t("settings"));
                settingBtn.onClick(()=>{
                    //@ts-ignore
                    this.app.setting.open();
                    //@ts-ignore
                    this.app.setting.openTabById("zettelkasten-navigation"); 
                })
            }

            if(this.plugin.settings.exportCanvas == true){
                const canvasBtn = new ExtraButtonComponent(toolButtonsDiv);
                canvasBtn.setIcon("layout-dashboard").setTooltip(t("export to canvas"));
                canvasBtn.onClick(async ()=>{
                    if(this.plugin.settings.graphType === "structure"){
                        await this.generateCanvasStr();
                    }else{                        
                        await this.generateCanvasStrGit();
                    }
                    await this.exportToCanvas();
                    
                })

            }
            
            if(this.plugin.settings.RandomMainNote == true && this.plugin.settings.MainNoteButton){

                const randomBtn = new ExtraButtonComponent(toolButtonsDiv);
                randomBtn.setIcon("dice-3").setTooltip(t("random main note"));
                randomBtn.onClick(async ()=>{                    
          
                    let randomMainNoteNode = this.plugin.MainNotes[Math.floor(Math.random()*this.plugin.MainNotes.length)];                          
                        
                    this.plugin.settings.lastRetrival = {
                        type: 'main',
                        ID: randomMainNoteNode.ID,
                        displayText: randomMainNoteNode.displayText,
                        filePath: randomMainNoteNode.file.path,
                        openTime: moment().format("YYYY-MM-DD HH:mm:ss"),
                    
                    }                 
                    await this.plugin.clearShowingSettings();
                    await this.IndexViewInterfaceInit();                                    

                })
            }

            if(this.plugin.settings.RandomIndex == true && this.plugin.settings.IndexButton){

                const randomBtn = new ExtraButtonComponent(toolButtonsDiv);
                randomBtn.setIcon("dices").setTooltip(t("random index"));
                randomBtn.onClick(async ()=>{

                    const indexFiles = this.app.vault.getMarkdownFiles()
                    .filter(f => f.path.startsWith(this.plugin.settings.FolderOfIndexes + '/'));  
                    
                    let randomIndex = indexFiles[Math.floor(Math.random()*indexFiles.length)];

                    this.plugin.settings.lastRetrival = {
                        type: 'index',
                        ID: '',
                        displayText: randomIndex.name,
                        filePath: randomIndex.path,
                        openTime: moment().format("YYYY-MM-DD HH:mm:ss"),
                    
                    }          
                    await this.plugin.clearShowingSettings();
                    await this.IndexViewInterfaceInit();                                    
                    
                })
            }

            if(this.plugin.settings.showAllToggle == true){
                const showAllBtn = new ExtraButtonComponent(toolButtonsDiv);
                showAllBtn.setIcon("trees").setTooltip(t("all trees"));
                showAllBtn.onClick(async ()=>{
                    this.plugin.settings.lastRetrival = {
                        type: 'all',
                        ID: '',
                        displayText: 'all trees',
                        filePath: '',
                        openTime: moment().format("YYYY-MM-DD HH:mm:ss"),                        
                    }
                    this.plugin.settings.showAll=true;  
                    this.plugin.settings.DisplayLevel = "end";    
                    await this.plugin.clearShowingSettings();
                    await this.IndexViewInterfaceInit();   
                })
            }

            if(this.plugin.settings.playControllerToggle === true){
                
                const playControllerDiv = indexMermaidDiv.createDiv("zk-play-controller");
                                
                const previousBtn = new ExtraButtonComponent(playControllerDiv);
                previousBtn
                .setIcon('arrow-left')
                .setTooltip(t("playPrevious"))
                .onClick(async ()=>{
                    this.playStatus.current = (this.playStatus.current - 1 + this.playStatus.total) % this.playStatus.total;
                    if(this.plugin.settings.graphType === "structure"){
                        await this.branchPlaying();
                    }else{
                        await this.branchPlayingGit();
                    }
                    
                })

                const nextBtn = new ExtraButtonComponent(playControllerDiv);
                nextBtn
                .setIcon('arrow-right')
                .setTooltip(t("playNext"))
                .onClick(async ()=>{
                    this.playStatus.current = (this.playStatus.current + 1) % this.playStatus.total;
                    if(this.plugin.settings.graphType === "structure"){
                        await this.branchPlaying();
                    }else{                      
                        await this.branchPlayingGit();
                    }
                })

                const fullScreenBtn = new ExtraButtonComponent(playControllerDiv);
                fullScreenBtn
                .setIcon('fullscreen')
                .setTooltip(t("fullscreen"))
                .onClick(()=>{
                    
                    let toggleClassList:string[] = [
                        '.workspace-ribbon.side-dock-ribbon.mod-left',
                        '.workspace-split.mod-horizontal.mod-left-split',
                        '.workspace-tab-header-container',
                        '.titlebar-button-container.mod-right',
                        `.status-bar`,
                    ];
                    toggleClassList.forEach((cls) => {
                        const elements = document.querySelectorAll(cls);
                        if (cls && elements) {
                            elements.forEach((element, i) => {
                                const cname = 'zk-hidden';
                                if(element.classList.contains(cname)){
                                    element.removeClass(cname);
                                } else{
                                    element.addClass(cname);
                                }
                            });
                        }
                    });
                })

                const playBtn = new ExtraButtonComponent(playControllerDiv);
                playBtn.setIcon("wand-2").setTooltip(t("growing animation"));
                playBtn.onClick(async ()=>{
                    if(this.plugin.settings.graphType === "structure"){
                        this.plugin.settings.FoldNodeArr = []; 
                        await this.branchGrowing(); 
                    }else{
                        await this.branchGrowingGit();
                    }
                })

            }
            
            if(this.plugin.settings.TableView == true){
                const tableBtn = new ExtraButtonComponent(toolButtonsDiv);
                tableBtn.setIcon("table").setTooltip(t("table view"))
                tableBtn.onClick(async ()=>{
                    this.plugin.tableArr =  this.branchAllNodes[this.plugin.settings.BranchTab].branchNodes.sort((a, b) => a.IDStr.localeCompare(b.IDStr));
                    //new tableModal(this.app, this.plugin, this.plugin.tableArr).open();
                    await this.plugin.openTableView();                    
                    await this.plugin.clearShowingSettings(this.plugin.settings.BranchTab);
                })
            }   

            if(this.plugin.settings.ListTree == true){           
                const listBtn = new ExtraButtonComponent(toolButtonsDiv);
                listBtn.setIcon("list-tree").setTooltip(t("list tree"))
                listBtn.onClick(async ()=>{
                    this.plugin.tableArr =  this.branchAllNodes[this.plugin.settings.BranchTab].branchNodes.sort((a, b) => a.IDStr.localeCompare(b.IDStr));
                    await this.plugin.openOutlineView();
                })

            }  

            if(this.plugin.settings.HistoryToggle == true){             

                const historyBtn = new ExtraButtonComponent(toolButtonsDiv);
                historyBtn.setIcon("history").setTooltip(t("History List"));
                historyBtn.onClick(async ()=>{                    
                   await this.plugin.openRecentView();
                })
            } 

        } 

        switch (this.plugin.settings.lastRetrival.type) {
            case 'main':
                let selectZKNodes = this.plugin.MainNotes.filter(n=>
                    n.file.path == this.plugin.settings.lastRetrival.filePath)
                
                if(selectZKNodes.length > 0){
                    if(this.plugin.settings.lastRetrival.ID !== ''){
                        let nodeIndex = selectZKNodes.findIndex(n=>n.ID == this.plugin.settings.lastRetrival.ID);
                        if(nodeIndex !== -1){
                            this.plugin.settings.BranchTab = nodeIndex;
                        }
                    }else{
                        this.plugin.settings.lastRetrival.ID = selectZKNodes[0].ID;
                        this.plugin.settings.lastRetrival.displayText = selectZKNodes[0].displayText;
                    }
                }
                
                if(selectZKNodes.length == 0){
                    new Notice(`Invalid main note: ${this.plugin.settings.lastRetrival.filePath}`)
                    return;
                } 

                branchEntranceNodeArr.push(...selectZKNodes);

                indexLinkDiv.createEl('abbr', { text: t("Current note: ") }); 

                indexFile = this.app.vault.getFileByPath(this.plugin.settings.lastRetrival.filePath);

                this.unshiftHistoryList(this.plugin.settings.lastRetrival);

                break;

            case 'index':
                if(!this.plugin.settings.lastRetrival.filePath.startsWith(this.plugin.settings.FolderOfIndexes))
            
                    return;
    
                branchEntranceNodeArr = await this.getBranchEntranceNode(this.plugin.settings.lastRetrival);
               
                indexLinkDiv.createEl('abbr', { text: t("Current index: ") });
    
                indexFile = this.app.vault.getFileByPath(this.plugin.settings.lastRetrival.filePath);
    
                this.plugin.settings.lastRetrival.displayText = indexFile.basename;

                this.unshiftHistoryList(this.plugin.settings.lastRetrival)
                
                break;

            case 'all':                
                indexLinkDiv.createEl('abbr', { text: t("all trees") }); 
                branchEntranceNodeArr = this.plugin.MainNotes.filter(n=>n.isRoot == true);
                this.plugin.settings.lastRetrival =  {
                    type: 'all',
                    ID: '',
                    displayText: t("all trees"),
                    filePath: '',
                    openTime: '',
                }          
                this.unshiftHistoryList(this.plugin.settings.lastRetrival);      
                break;
            default:

                let node = this.plugin.MainNotes[Math.floor(Math.random()*(this.plugin.MainNotes.length))];
                if(node) {
                    this.plugin.settings.lastRetrival =  {
                        type: 'main',
                        ID: node.ID,
                        displayText: node.displayText,
                        filePath: node.file.path,
                        openTime: '',
                    }
                }
                branchEntranceNodeArr.push(node);

                indexLinkDiv.createEl('abbr', { text: t("Current note: ") });    
                this.unshiftHistoryList(this.plugin.settings.lastRetrival)
                indexFile = this.app.vault.getFileByPath(this.plugin.settings.lastRetrival.filePath);
                break;
        }

        if (indexFile instanceof TFile) {
            
            let link = indexLinkDiv.createEl('a', { text: `【${this.plugin.settings.lastRetrival.displayText}】` });
            
            link.addEventListener("click", async (event: MouseEvent) => {
                if (event.ctrlKey) {
                    await this.app.workspace.openLinkText("", indexFile.path, 'tab');
                } else {
                    await this.app.workspace.openLinkText("", indexFile.path);
                }

            });
            link.addEventListener(`mouseover`, (event: MouseEvent) => {
                this.app.workspace.trigger(`hover-link`, {
                    event,
                    source: ZK_NAVIGATION,
                    hoverParent: link,
                    linktext: "",
                    targetEl: link,
                    sourcePath: indexFile.path,
                })
            });
        }
        
        if(branchEntranceNodeArr.length >0){

            switch(this.plugin.settings.graphType){
                case "structure":
                    await this.generateFlowchart(branchEntranceNodeArr, indexMermaidDiv);
                    break;
                case "roadmap":
                    await this.generateGitgraph(branchEntranceNodeArr, indexMermaidDiv);
                    break;
                default:
                    //do nothing
            }    

            await this.addBranchIcon(branchEntranceNodeArr, indexLinkDiv);
            
        }

        if(this.plugin.settings.ListTree === true){
            this.plugin.tableArr =  this.branchAllNodes[this.plugin.settings.BranchTab].branchNodes;
            this.app.workspace.trigger("zk-navigation:refresh-outline-view");
        }
        
        if(this.plugin.settings.HistoryToggle === true){ 
            this.app.workspace.trigger("zk-navigation:refresh-recent-view");
        }

        
        if(this.plugin.settings.TableView === true){ 
            this.plugin.tableArr =  this.branchAllNodes[this.plugin.settings.BranchTab].branchNodes.sort((a, b) => a.IDStr.localeCompare(b.IDStr));
            this.app.workspace.trigger("zk-navigation:refresh-table-view");
        }

        if(this.plugin.settings.playControllerToggle === true){
            this.resetController();
        }

        this.plugin.indexViewOffsetWidth = this.containerEl.offsetWidth;
        this.plugin.indexViewOffsetHeight = this.containerEl.offsetHeight;
    }


    async addBranchIcon(branchEntranceNodeArr:ZKNode[], indexLinkDiv:HTMLDivElement){
        if(branchEntranceNodeArr.length > 1){

            indexLinkDiv.createEl('small', { text: ` >> `});
            
            for(let i = 0; i < branchEntranceNodeArr.length; i++){

                let node = branchEntranceNodeArr[i];
                let branchTab = indexLinkDiv.createEl('span').createEl('a', { text: `🌿${node.ID} (${this.plugin.MainNotes.filter(n=>n.IDStr.startsWith(node.IDStr) && n.ID.startsWith(node.ID)).length}) `,cls:"zk-branch-tab"});
                
                branchTab.addEventListener("click", async () => {                        
                    await this.openBranchTab(i);
                    this.resetController();
                });                   
                
            }
            
            await this.openBranchTab(this.plugin.settings.BranchTab);
        } 
    }

    async generateFlowchart(branchEntranceNodeArr:ZKNode[], indexMermaidDiv:HTMLElement){
        this.branchAllNodes = [];
        for (let i = 0; i < branchEntranceNodeArr.length; i++) {            

            const branchNodes = await this.getBranchNodes(branchEntranceNodeArr[i]);
            this.branchAllNodes.push({branchTab:i,branchNodes:branchNodes});
            let mermaidStr = await this.generateFlowchartStr(branchNodes, branchEntranceNodeArr[i],this.plugin.settings.DirectionOfBranchGraph);
            let zkGraph = indexMermaidDiv.createEl("div", { cls: "zk-index-mermaid" });
            zkGraph.id = `zk-index-mermaid-${i}`;       

            await addSvgPanZoom(zkGraph, indexMermaidDiv, i, this.plugin, mermaidStr, (this.containerEl.offsetHeight - 100));
          
            const indexMermaid = document.getElementById(zkGraph.id)
            
            if (indexMermaid !== null) {
                let nodeGArr = indexMermaid.querySelectorAll("[id*='-svg-flowchart-']");
                let flowchartG = indexMermaid.querySelector("g.nodes");
                                
                if (flowchartG !== null) {

                    let nodeArr = flowchartG.getElementsByClassName("nodeLabel");

                    for (let i = 0; i < nodeArr.length; i++) {

                        let link = document.createElement('a');
                        link.addClass("internal-link");
                        let nodePosStr = nodeGArr[i].id.split('-').at(-2);
                        let node = this.plugin.MainNotes.filter(n => n.position == Number(nodePosStr))[0];
                        link.textContent = nodeArr[i].getText();
                        nodeArr[i].textContent = "";
                        nodeArr[i].appendChild(link);
                        
                        const element = nodeGArr[i] as HTMLElement
                        element.addEventListener('contextmenu', (event: MouseEvent) => {
                            
                            const menu = new Menu();

                            for(let command of this.plugin.settings.NodeCommands){
                                menu.addItem((item) =>
                                    item
                                      .setTitle(command.name)
                                      .setIcon(command.icon)
                                      .onClick(async() => {
                                        let copyStr:string = '';
                                        switch(command.copyType){
                                            case 1:
                                                copyStr = node.ID;
                                                break;
                                            case 2:
                                                copyStr = node.file.path;
                                                break;
                                            case 3:
                                                copyStr = moment(node.ctime).format(this.plugin.settings.datetimeFormat);
                                                break;
                                            default:
                                                break;
                                        }
                                        if(copyStr !== ''){
                                            await navigator.clipboard.writeText(copyStr);
                                        }       
                                        this.app.commands.executeCommandById(command.id); 
                                      })
                                )
                            }                                
                            menu.showAtMouseEvent(event);
                        });

                        if(this.plugin.settings.displayTimeToggle === true){
                            let nodeParent = nodeArr[i].parentElement;
                            if(nodeParent !== null){
                                setTooltip(nodeParent, `${t("created")}: ${moment(node.ctime).format(this.plugin.settings.datetimeFormat)}`)
                            }
                        }
                            
                        link.addEventListener("click", async (event: MouseEvent) => {
                            if (event.ctrlKey) {
                                await navigator.clipboard.writeText(node.ID)
                                new Notice(node.ID + " copied")
                                event.stopPropagation();
                            }
                        })                

                        element.addEventListener("click", async (event: MouseEvent) => {
                            if (event.ctrlKey) {
                                await this.app.workspace.openLinkText("", node.file.path, 'tab');
                                
                            }else if(event.shiftKey){
                                this.plugin.settings.lastRetrival =  {
                                    type: 'main',
                                    ID: node.ID,
                                    displayText: node.displayText,
                                    filePath: node.file.path,
                                    openTime: moment().format("YYYY-MM-DD HH:mm:ss"),
                                }
                                await this.plugin.clearShowingSettings();
                                await this.IndexViewInterfaceInit();
                            }else if(event.altKey){
                                this.plugin.retrivalforLocaLgraph = {
                                    type: '1',
                                    ID: node.ID,
                                    IDStr: node.IDStr,
                                    filePath: node.file.path,
            
                                };       
                                await this.plugin.openGraphView();
                            }else{
                                await this.app.workspace.openLinkText("", node.file.path)
                            }
                        })
                        element.addEventListener("touchend", async () => { 
                            await this.app.workspace.openLinkText("", node.file.path)
                        })

                        element.addEventListener(`mouseover`, (event: MouseEvent) => {
                            this.app.workspace.trigger(`hover-link`, {
                                event,
                                source: ZK_NAVIGATION,
                                hoverParent: this,
                                linktext: "",
                                targetEl: link,
                                sourcePath: node.file.path,
                            })
                        });
                    }
                }
                for (let foldNode of this.plugin.settings.FoldNodeArr.filter(n => n.graphID == zkGraph.id)) {
                    
                    let hideNodes = this.plugin.MainNotes.filter(n =>
                        n.IDStr.startsWith(foldNode.nodeIDstr) && n.ID.startsWith(foldNode.nodeID) && (n.IDStr !== foldNode.nodeIDstr)
                    );
                    
                    for (let hideNode of hideNodes) {
                        let hideNodeGArr = indexMermaid.querySelectorAll(`[data-id*='-svg-flowchart-${hideNode.position}']`);
                        new Notice(hideNodeGArr.length.toString())
                        hideNodeGArr.forEach((item) => {
                            item.setAttr("style", "display:none");
                        })

                        let hideLines = indexMermaid.querySelectorAll(`[data-id^='L_${hideNode.position}']`);

                        hideLines.forEach((item) => {
                            item.setAttr("style", "display:none");
                        })
                    }

                    let hideLines = indexMermaid.querySelectorAll(`[id^='L_${foldNode.position}']`);
                    hideLines.forEach((item) => {
                        item.setAttr("style", "display:none");
                    })
                        
                }
                if (this.plugin.settings.FoldToggle == true) {                    
                    await this.addFoldIcon(indexMermaid);
                }

            }
        }
    }

    async generateGitgraph(branchEntranceNodeArr:ZKNode[], indexMermaidDiv:HTMLElement){
        this.branchAllNodes = [];
        this.allGitBranch = [];
        for (let i = 0; i < branchEntranceNodeArr.length; i++) {

            const branchNodes = await this.getBranchNodes(branchEntranceNodeArr[i]);
            this.branchAllNodes.push({branchTab:i,branchNodes:branchNodes});
            
            let mermaidStr = await this.generateGitgraphStr(branchNodes, branchEntranceNodeArr[i], i);
            let zkGraph = indexMermaidDiv.createEl("div", { cls: "zk-index-mermaid" });
            zkGraph.id = `zk-index-mermaid-${i}`;     
            
            await addSvgPanZoom(zkGraph, indexMermaidDiv, i, this.plugin, mermaidStr, (this.containerEl.offsetHeight - 100));
                        
            const indexMermaid = document.getElementById(zkGraph.id)

            if (indexMermaid !== null) {  

                const gElements = indexMermaid.querySelectorAll('g.commit-bullets');

                const circles = gElements[1].querySelectorAll("circle.commit")
                const circleNodes = Array.from(circles);
                gElements[1].textContent = "";
                for(let j=0;j<circleNodes.length;j++){

                    let link = document.createElementNS('http://www.w3.org/2000/svg', "a");
                    link.appendChild(circleNodes[j]);
                    gElements[1].appendChild(link);                   
                     

                    let nodes = this.branchAllNodes[i].branchNodes;

                    let nodeArr = nodes.filter(n=>n.gitNodePos === j);
                    if(nodeArr.length > 0){
                        let node = nodeArr[0];
                        
                        const element = circleNodes[j] as HTMLElement
                        element.addEventListener("click", async (event: MouseEvent) => {  
                            if (event.ctrlKey) {
                                await this.app.workspace.openLinkText("", node.file.path, 'tab');
                            }else if(event.shiftKey){
                                this.plugin.settings.lastRetrival =  {
                                    type: 'main',
                                    ID: node.ID,
                                    displayText: node.displayText,
                                    filePath: node.file.path,
                                    openTime: moment().format("YYYY-MM-DD HH:mm:ss"),
                                }
                                await this.plugin.clearShowingSettings();
                                await this.IndexViewInterfaceInit();
                            }else if(event.altKey){
                                this.plugin.retrivalforLocaLgraph = {
                                    type: '1',
                                    ID: node.ID,
                                    IDStr: node.IDStr,
                                    filePath: node.file.path,
            
                                };       
                                await this.plugin.openGraphView();
                            }else{
                                await this.app.workspace.openLinkText("", node.file.path)
                            }
                            
                        })
                        element.addEventListener("touchend", async () => { 
                            await this.app.workspace.openLinkText("", node.file.path)
                        })
                        element.addEventListener('contextmenu', (event: MouseEvent) => {
                                    
                            const menu = new Menu();
                            for(let command of this.plugin.settings.NodeCommands){
                                menu.addItem((item) =>
                                    item
                                    .setTitle(command.name)
                                    .setIcon(command.icon)
                                    .onClick(async() => {
                                        let copyStr:string = '';
                                        switch(command.copyType){
                                            case 1:
                                                copyStr = node.ID;
                                                break;
                                            case 2:
                                                copyStr = node.file.path;
                                                break;
                                            case 3:
                                                copyStr = moment(node.ctime).format(this.plugin.settings.datetimeFormat);
                                                break;
                                            default:
                                                break;
                                        }
                                        if(copyStr !== ''){
                                            await navigator.clipboard.writeText(copyStr);
                                        }       
                                        this.app.commands.executeCommandById(command.id); 
                                    })
                                )
                            }                       
                            menu.showAtMouseEvent(event);
                        });
                        element.addEventListener(`mouseover`, (event: MouseEvent) => {
                            this.app.workspace.trigger(`hover-link`, {
                                event,
                                source: ZK_NAVIGATION,
                                hoverParent: "",
                                linktext: "",
                                targetEl: circleNodes[j],
                                sourcePath: node.file.path,
                            })
                        });                            
                    } 
                }
            }
        }
    }
    
    resetController(){
        
        this.plugin.tableArr =  this.branchAllNodes[this.plugin.settings.BranchTab].branchNodes.sort((a, b) => a.ctime - b.ctime);
    
        const branchMermaid = document.getElementById(`zk-index-mermaid-${this.plugin.settings.BranchTab}-svg`)

        if(branchMermaid == null) return;      
        if(this.plugin.settings.graphType === "structure") {
            this.playStatus = {
                current:-1,
                total:this.plugin.tableArr.length,
                nodeGArr: Array.from(branchMermaid.querySelectorAll("[id*='-svg-flowchart-']")),
                lines: Array.from(branchMermaid.querySelectorAll(`[data-id^='L_']`)),
                labels:[],
            }
                
            this.playStatus.nodeGArr.forEach((item)=>{
                item.removeClass("zk-hidden");
            })
    
            this.playStatus.lines.forEach((item)=>{
                item.removeClass("zk-hidden");
            })
        }else{

            let nodeGArr:Element[] = [];
            let lines:Element[] = [];
            let lables:Element[] = [];

            const gElements = branchMermaid.querySelectorAll('g.commit-bullets');
            gElements.forEach((gElement)=>{
                const circleNodes = gElement.querySelectorAll("circle.commit");
                if(circleNodes.length>0){
                    nodeGArr = Array.from(circleNodes);
                }
            })            

            const aElements = branchMermaid.querySelectorAll('g.commit-arrows');
            aElements.forEach((aElement)=>{
                const pathNodes = aElement.querySelectorAll("path.arrow");
                if(pathNodes.length>0){
                    lines = Array.from(pathNodes);
                }
            })          

            const lElements = branchMermaid.querySelectorAll('g.commit-labels');
            lElements.forEach((lElement)=>{
                const pathNodes = lElement.querySelectorAll("g");
                if(pathNodes.length>0){
                    lables = Array.from(pathNodes);
                }
            })

            this.playStatus = {
                current:-1,
                total: this.plugin.tableArr.length,
                nodeGArr: nodeGArr,
                lines: lines,
                labels: lables,
            }    
            this.playStatus.nodeGArr.forEach((item)=>{
                item.removeClass("zk-hidden");
            })
    
            this.playStatus.lines.forEach((item)=>{
                item.removeClass("zk-hidden");
            })  
            this.playStatus.labels.forEach((item)=>{
                item.removeClass("zk-hidden");
            })        
        }     


        
    }

    async openBranchTab(tabNo:number){

        this.plugin.settings.BranchTab = tabNo;        

        const branchGraph = document.getElementsByClassName("zk-index-mermaid");
        const branchTabs = document.getElementsByClassName("zk-branch-tab");

        for(let i=0; i<branchGraph.length;i++){
            branchGraph[i].addClass("zk-hidden");
            branchTabs[i].removeClass("zk-branch-tab-select");

        }

        branchGraph[tabNo].removeClass("zk-hidden");
        branchTabs[tabNo].addClass("zk-branch-tab-select");

        if(this.plugin.settings.ListTree === true){
            this.plugin.tableArr =  this.branchAllNodes[this.plugin.settings.BranchTab].branchNodes;
            this.app.workspace.trigger("zk-navigation:refresh-outline-view");
        }

        if(this.plugin.settings.TableView === true){
            this.plugin.tableArr =  this.branchAllNodes[this.plugin.settings.BranchTab].branchNodes;
            this.app.workspace.trigger("zk-navigation:refresh-table-view");
        }
        
    }

    async getBranchEntranceNode(lastRetrival: Retrival) { 

        let branchNodeArr: ZKNode[] = [];
        
        const indexFile = this.app.vault.getFileByPath(lastRetrival.filePath);     

        if (indexFile !== null) {
            
            const resolvedLinks = this.app.metadataCache.resolvedLinks;
            let frontLinks: string[] = Object.keys(resolvedLinks[indexFile.path])
                .filter(l => l.endsWith("md"));

            if (frontLinks.length > 0) {
                for (let link of frontLinks) {
                    let branchFile = this.app.vault.getFileByPath(link);

                    if (branchFile) {
                        let nodes = this.plugin.MainNotes.filter(l => l.file.path == branchFile?.path);
                        if (nodes.length > 0) {
                            branchNodeArr.push(...nodes);
                        }
                    }
                }
            }

            if (this.plugin.settings.lastRetrival.type !== 'index' && branchNodeArr.length == 0) {
                new Notice(`${t("Index: ")}【${indexFile.basename}】${t("has no valid main note outlinks")}`);
            }
        }

        return branchNodeArr;
    }

    async getBranchNodes(entranceNode: ZKNode) {

        let branchNodes: ZKNode[] = [];
        let startNode = entranceNode;

        // Starting node
        switch (this.plugin.settings.StartingPoint) {
            case "root":
                let frontNodes = this.plugin.MainNotes.filter(n => entranceNode.IDStr.startsWith(n.IDStr) && entranceNode.ID.startsWith(n.ID));

                if (frontNodes.length > 0) {
                    startNode = frontNodes[0];

                } else {
                    new Notice("Can't find the root of the branch!");
                }

                branchNodes = this.plugin.MainNotes.filter(n => n.IDStr.startsWith(startNode.IDStr) &&  n.ID.startsWith(startNode.ID));

                break;

            case "parent":
                if (entranceNode.IDArr.length > 1) {
                    let fatherArr = entranceNode.IDArr.slice(0, entranceNode.IDArr.length - 1);

                    let fatherNode = this.plugin.MainNotes
                        .find(n => n.IDStr == fatherArr.toString() && entranceNode.ID.startsWith(n.ID));

                    if (typeof fatherNode !== 'undefined') {
                        startNode = fatherNode;

                    } else {
                        startNode = entranceNode;
                    }

                } else {
                    startNode = entranceNode;
                }

                // only keep the father, siblings and sons of entranceNode
                branchNodes = this.plugin.MainNotes
                    .filter(n => n.IDStr.startsWith(startNode.IDStr) && n.ID.startsWith(startNode.ID))
                    .filter(n => (n.IDStr.startsWith(entranceNode.IDStr) && n.ID.startsWith(entranceNode.ID)) || (n.IDArr.length <= entranceNode.IDArr.length));

                break;
            default:
                branchNodes = this.plugin.MainNotes.filter(n => n.IDStr.startsWith(entranceNode.IDStr) && n.ID.startsWith(entranceNode.ID));

        }

        // branch level
        if (this.plugin.settings.DisplayLevel == "next") {

            branchNodes = branchNodes.filter(n => !(n.IDStr.startsWith(entranceNode.IDStr) && n.ID.startsWith(entranceNode.ID)) ||
                n.IDArr.length <= entranceNode.IDArr.length + 1);
        }

        //calculate width for siblings
        if(this.plugin.settings.siblingLenToggle === true){
            const maxLength =  Math.max(...branchNodes.map(n=>n.IDArr.length));
            const minLength =  Math.min(...branchNodes.map(n=>n.IDArr.length));
    
            for(let i=minLength;i<=maxLength;i++){
                let layerNodes = branchNodes.filter(n=>n.IDArr.length === i);
                if(layerNodes.length > 1){
                    let maxTextLen = Math.max(...layerNodes.map(n=>displayWidth(n.displayText)));
                    for(let node of layerNodes){
                        node.fixWidth = 6 * maxTextLen + 6;
                    }
                }else{
                    layerNodes[0].fixWidth = 0;
                }
                
            }
            
        }

        return branchNodes;

    }

    async generateGitgraphStr(Nodes: ZKNode[], entranceNode: ZKNode, branchTab:number) {

        this.generateGitBranch(Nodes,branchTab);
        this.order = 0;
        this.result = [];
        let temBranches = this.gitBranches.filter(b=>b.branchName === "main");
        this.gitBranches = this.gitBranches.filter(b=>b.branchName !== "main");
        
        if(temBranches.length > 0){

            if(this.plugin.settings.gitUncrossing === true){
                this.orderGitBranch_uncrossing(temBranches[0]);
            }else{
                this.result = temBranches.concat(this.gitBranches);
            }
            let git:AllGitBranch = {
                branchTab: branchTab,
                gitBranches: this.result,
                indexNode: entranceNode,
            }
            this.allGitBranch.push(git);
            
        }            

        temBranches = this.result.filter(b=>b.branchName === "main")
        this.gitBranches = this.result.filter(b=>b.branchName !== "main")
        let gitNodePos:number = 0;
        let gitStr:string = '';
        while(temBranches.length > 0){
            
            let nextBranch = temBranches.reduce((min,obj) =>{
                
                return min && min.nodes[min.currentPos].ctime < obj.nodes[obj.currentPos].ctime? min:obj;
            }, temBranches[0])
            
            let branchIndex = temBranches.indexOf(nextBranch);
            
            let nextNode = temBranches[branchIndex].nodes[temBranches[branchIndex].currentPos];
            temBranches[branchIndex].currentPos = temBranches[branchIndex].currentPos + 1;
                        
            nextNode.gitNodePos = gitNodePos
            gitNodePos = gitNodePos + 1;

            if(nextBranch.active === false){
                gitStr = gitStr + `checkout ${nextBranch.branchPoint.branchName}\n`
                nextBranch.active = true;
            }
            gitStr = gitStr + `checkout ${nextBranch.branchName}
            commit id: "${nextNode.displayText}"`
            
            if(nextNode.ID === entranceNode.ID && nextNode.IDStr === entranceNode.IDStr){	
                gitStr = gitStr + `tag: "index🌿"`// `type: HIGHLIGHT`
            }
            
            gitStr = gitStr + `\n`
        
            //if(temBranches[branchIndex].nodes.length === 0){
            if(temBranches[branchIndex].nodes.length === temBranches[branchIndex].currentPos){
                temBranches.splice(branchIndex,1);
            }
            let newBranches = this.gitBranches.filter(n=>n.branchPoint.ID == nextNode.ID && n.branchPoint.IDStr == nextNode.IDStr);
            // 必须先声明分支
            for(let branch of newBranches){
                temBranches.push(branch);
                gitStr = gitStr + `branch ${branch.branchName} order: ${branch.order}\n`
            }
        }	    

        let mermaidStr: string = `%%{init: { 'logLevel': 'debug', 'theme': 'base', 'gitGraph': {'showBranches': false, 'parallelCommits': ${this.plugin.settings.nodeClose}, 'rotateCommitLabel': true}} }%%
                                gitGraph
                                ${gitStr}
                                `;    
        return mermaidStr; 
    }

    generateGitBranch(Nodes: ZKNode[], branchTab:number) {
        const maxLength = Math.max(...Nodes.map(n=>n.IDArr.length));
        const minLength = Math.min(...Nodes.map(n=>n.IDArr.length));

        this.gitBranches = [];
        
        this.gitBranches.push({
            branchName: "main",
            branchPoint: Nodes[0],
            nodes: Nodes.filter(l=>l.IDArr.length === minLength),
            currentPos: 0,
            order: 0,
            positionX: 0,
            active: true,
        })

        let index = this.branchAllNodes[branchTab].branchNodes.indexOf(Nodes[0])

        if(index > -1){
            this.branchAllNodes[branchTab].branchNodes[index].branchName = "main"
        }

        for(let i=minLength;i<maxLength;i++){
            let layerNodes = Nodes.filter(n=>n.IDArr.length === i);
	        for(let fatherNode of layerNodes){
                let sons = Nodes.filter(n=>n.IDArr.length === i+1 && n.IDArr.slice(0,-1).toString() === fatherNode.IDStr);
                if(sons.length > 0){
                    let firstSon = sons.reduce((min,obj) =>{
                        return min && min.ctime < obj.ctime? min:obj;
                    }, sons[0]);

                    if(/[0-9]/.test(firstSon.ID.slice(-1))){
                        this.distinguishSons(Nodes,fatherNode,branchTab,i, /[0-9]/);
                        this.distinguishSons(Nodes,fatherNode,branchTab,i, /[a-zA-Z]/);
                    }else{                        
                        this.distinguishSons(Nodes,fatherNode,branchTab,i, /[a-zA-Z]/);
                        this.distinguishSons(Nodes,fatherNode,branchTab,i, /[0-9]/);
                    }
                }
            }
        }
    }

    distinguishSons(Nodes: ZKNode[], fatherNode: ZKNode,branchTab:number, i:number, regExp:RegExp){
        let sons = Nodes.filter(n=>n.IDArr.length === i+1 && regExp.test(n.ID.slice(-1)) && n.IDArr.slice(0,-1).toString() === fatherNode.IDStr && n.ID.startsWith(fatherNode.ID));
        if(sons.length>0){
            let branchName = `B${this.gitBranches.length}`;
            let gitBranch: GitBranch = {
                branchName: branchName,
                branchPoint: fatherNode,
                nodes: sons,
                currentPos: 0,
                positionX: 0,
                order: this.gitBranches.length,
                active: false,
            };
            this.gitBranches.push(gitBranch);
            for(let node of sons){
                let index = this.branchAllNodes[branchTab].branchNodes.indexOf(node);
                this.branchAllNodes[branchTab].branchNodes[index].branchName = branchName;							
            }	

        }
    }

    orderGitBranch_uncrossing(current:GitBranch){
        
        current.order = this.order;
        this.result.push(current);
     
        this.order = this.order + 1;				
        for(let i=current.nodes.length-1;i>=0;i--){
        let branches = this.gitBranches.filter(b=>b.branchPoint.ID === current.nodes[i].ID && b.branchPoint.IDStr === current.nodes[i].IDStr);
            if(branches.length > 0){               
                branches.sort((a, b) => a.nodes[0].ctime - b.nodes[0].ctime);
                for(let next of branches){
                    this.orderGitBranch_uncrossing(next);
                }
            }
        }
    }

    async generateFlowchartStr(Nodes: ZKNode[], entranceNode: ZKNode, direction: string) {
        
        let mermaidStr: string = `%%{ init: { 'flowchart': { 'curve': 'base', 'wrappingWidth': '3000' },
        'themeVariables':{ 'fontSize': '12px'}}}%% flowchart ${direction};\n`;

        for (let node of Nodes) {
            
            let nodeText = node.displayText;
            let fixWidth = node.fixWidth;
            
            if(this.plugin.settings.siblingLenToggle === true && node.fixWidth > 0){
                mermaidStr = mermaidStr + `${node.position}("<p style='width:${fixWidth}px;'>${nodeText}</p>");\n`;
            }else{
                mermaidStr = mermaidStr + `${node.position}("${nodeText}");`;
            }
            
            if (node.IDStr.startsWith(entranceNode.IDStr) && node.ID.startsWith(entranceNode.ID)) {
                mermaidStr = mermaidStr + `style ${node.position} fill:${this.plugin.settings.nodeColor},stroke:#333,stroke-width:1px \n`;
            } else {
                mermaidStr = mermaidStr + `style ${node.position} fill:#fff; \n`;
            }

        }
        
        for (let node of Nodes) {

            let sonNodes = Nodes.filter(n => (n.IDArr.length - 1 == node.IDArr.length)
                && n.IDStr.startsWith(node.IDStr) && n.ID.startsWith(node.ID));

            for (let son of sonNodes) {

                mermaidStr = mermaidStr + `${node.position} --> ${son.position};\n`;

            }
        }

        if (this.plugin.settings.RedDashLine === true) {

            for (let node of Nodes) {
                if (/^[a-zA-Z]$/.test(node.ID.slice(-1))) {
                    //红色虚线边
                    mermaidStr = mermaidStr + `style ${node.position} stroke:#f66,stroke-width:2px,stroke-dasharray: 1 \n`;
                }
            }
        }
        
        return mermaidStr;
    }

    unshiftHistoryList(lastRetrival:Retrival) {

        let a  = this.plugin.settings.HistoryList.find(n=>n.type == lastRetrival.type 
            && n.filePath == lastRetrival.filePath && n.ID == lastRetrival.ID);

        if(a){
            let index  = this.plugin.settings.HistoryList.indexOf(a);
            if(index > -1){
                this.plugin.settings.HistoryList.splice(index,1);
            }
        }
        
        lastRetrival.openTime = moment().format("YYYY-MM-DD HH:mm:ss");
        
        this.plugin.settings.HistoryList.unshift(lastRetrival);

        if(this.plugin.settings.HistoryList.length > this.plugin.settings.HistoryMaxCount){
            this.plugin.settings.HistoryList = this.plugin.settings.HistoryList.slice(0, this.plugin.settings.HistoryMaxCount);
        }        
    }

    async generateCanvasStr(){
        let nodes = this.branchAllNodes.find(b=>b.branchTab == this.plugin.settings.BranchTab)?.branchNodes;
        if(typeof nodes === 'undefined') return;        
        nodes.sort((a, b) => a.IDStr.localeCompare(b.IDStr));

        let cardWidth = this.plugin.settings.cardWidth;
        let cardHeight = this.plugin.settings.cardHeight;
        let intervalX = cardWidth/2;
        let intervalY =  cardHeight/8;
        let fromSide = "right";
        let toSide = "left";
        let direction = this.plugin.settings.DirectionOfBranchGraph;


        switch(direction){
            case "RL":
                cardWidth = -cardWidth;
                //cardHeight = cardHeight;
                intervalX = cardWidth/2;
                intervalY =  cardHeight/8;
                fromSide = "left";
                toSide = "right";
                break;
            case "TB":
                //cardWidth = cardWidth;
                //cardHeight = cardHeight;
                intervalX = cardHeight/8;
                intervalY =  cardWidth/2;
                fromSide = "bottom";
                toSide = "top";
                break;
            case "BT":
                cardWidth = -cardWidth;
                //cardHeight = cardHeight;
                intervalX = -cardHeight/8;
                intervalY =  -cardWidth/2;
                fromSide = "top";
                toSide = "bottom";
                break;
            default:

                break;
        }

        const maxLength =  Math.max(...nodes.map(n=>n.IDArr.length));
        const minLength =  Math.min(...nodes.map(n=>n.IDArr.length));
        

        for(let i=maxLength-1;i>=minLength;i--){
            let layerNodes = nodes.filter(n=>n.IDArr.length === i);
            
            for(let node of layerNodes){
                let sons = nodes.filter(n=>n.IDStr.startsWith(node.IDStr) && n.ID.startsWith(node.ID) && n.IDArr.length == i+1)
                if(sons.length > 0){
                    let target = nodes.indexOf(node)
                    if(target >= 0){
                        nodes[target].nodeSons = sons.reduce((count, node) => count+node.nodeSons, 0);
                    }
                }else{
                    node.nodeSons = 1;
                }
            }
        }

        for(let i=minLength;i<=maxLength;i++){
            let layerNodes = nodes.filter(n=>n.IDArr.length === i);
            let deep:number = 0;
            for(let j=0; j<layerNodes.length; j++){
                
                let father = nodes.find(n=>layerNodes[j].IDStr.startsWith(n.IDStr) && layerNodes[j].ID.startsWith(n.ID) && (n.IDArr.length === i-1));
                if(typeof father !== 'undefined'){

                    layerNodes[j].startY = father.startY + deep;
                    
                    let height = intervalY*(layerNodes[j].nodeSons-1) + cardHeight*layerNodes[j].nodeSons;
         
                    layerNodes[j].height = father.startY + deep + height/2;

                    deep = deep + height + intervalY;

                    if(j<layerNodes.length - 1){
                        let nextFather = nodes.find(n=>layerNodes[j+1].IDStr.startsWith(n.IDStr) && layerNodes[j+1].ID.startsWith(n.ID) && (n.IDArr.length === i-1));
                        if(typeof nextFather !== 'undefined' && father !== nextFather){
                            deep = 0;
                        }
                    }

                }else{                    
                    layerNodes[j].height = (intervalY*(layerNodes[j].nodeSons-1) + cardHeight*layerNodes[j].nodeSons)/2; 
                }
            }
        }

        this.tightCards(nodes, intervalY, cardHeight);

        let canvasNodeStr:string = "";
        let canvasEdgeStr:string = "";
        for(let i=0;i<nodes.length;i++){

            let positionX:number = (nodes[i].IDArr.length - nodes[0].IDArr.length)*(cardWidth + intervalX);
            let positionY:number = nodes[i].height;
            if(direction === "LR" || direction === "RL"){
                canvasNodeStr = canvasNodeStr + `
                {"id":"${nodes[i].randomId}","x":${positionX},"y":${positionY},"width":${Math.abs(cardWidth)},"height":${Math.abs(cardHeight)},"type":"file","file":"${nodes[i].file.path}"${this.getCanvasCardSetting(nodes[i].file)}},`
            }else{
                canvasNodeStr = canvasNodeStr + `
                {"id":"${nodes[i].randomId}","x":${positionY},"y":${positionX},"width":${Math.abs(cardWidth)},"height":${Math.abs(cardHeight)},"type":"file","file":"${nodes[i].file.path}"${this.getCanvasCardSetting(nodes[i].file)}},`

            }
            let IDStr = nodes[i].IDStr;
            let IDArr = nodes[i].IDArr;
            let ID = nodes[i].ID;
            
            let sonNodes = nodes.filter(n=>n.IDStr.startsWith(IDStr) && n.ID.startsWith(ID) && n.IDArr.length == IDArr.length+1);
                        
            for(let son of sonNodes){
                canvasEdgeStr = canvasEdgeStr + `
                {"id":"${random(16)}","fromNode":"${nodes[i].randomId}","fromSide":"${fromSide}","toNode":"${son.randomId}","toSide":"${toSide}"${this.getCanvasArrowSetting()}},`
            }

        }

        if(canvasNodeStr.length > 0 ){
            canvasNodeStr = canvasNodeStr.slice(0,-1);
        }
        if(canvasEdgeStr.length > 0 ){
            canvasEdgeStr = canvasEdgeStr.slice(0,-1);
        }
        this.fileContent = `{
        "nodes":[${canvasNodeStr}
        ],
        "edges":[${canvasEdgeStr}
	    ]
        }`;
    }

    tightCards(nodes:ZKNode[], intervalY:number, cardHeight:number){

        const maxLength =  Math.max(...nodes.map(n=>n.IDArr.length));
        const minLength =  Math.min(...nodes.map(n=>n.IDArr.length));

        for(let i=maxLength-1;i>=minLength;i--){
            let layerNodes = nodes.filter(n=>n.IDArr.length === i);
            
            for(let node of layerNodes){                
                let sons = nodes.filter(n=>n.IDStr.startsWith(node.IDStr) && n.ID.startsWith(node.ID) && n.IDArr.length == i+1)
                if(sons.length > 1){
                    //上半子节点
                    let upSons = sons.filter(n=>n.height + cardHeight < node.height + (cardHeight + intervalY)/2);
                    for(let j=upSons.length-1;j>=0;j--){
                        let gapYArr:number[] = [];                         
                        let sequentNodes = nodes.filter(n=>n.IDStr.startsWith(upSons[j].IDStr) && n.ID.startsWith(upSons[j].ID));                        
                        let maxLen =  Math.max(...sequentNodes.map(n=>n.IDArr.length));
                        for(let k=upSons[j].IDArr.length;k<=maxLen;k++){
                            let temLayerNodes = sequentNodes.filter(n=>n.IDArr.length === k);
                            let maxHeightNode = temLayerNodes.find(n=>n.height == Math.max(...temLayerNodes.map(n=>n.height)));
                            if(typeof maxHeightNode !== 'undefined'){                                
                                let columnNodes = nodes.filter(n=>n.IDArr.length === k);
                                let nextNodeIndex = columnNodes.indexOf(maxHeightNode) + 1;
                                let nextNode = columnNodes[nextNodeIndex];
                                if(typeof nextNode !== 'undefined'){
                                    let gapY = nextNode.height - maxHeightNode.height - cardHeight;
                                    if(gapY >= intervalY){
                                        gapYArr.push(gapY);
                                    }                                     
                                }
                            }
                        }                        
                        if(gapYArr.length > 0){
                            if(j==upSons.length-1){
                                let firstGapY = node.height + (cardHeight+intervalY)/2 - upSons[upSons.length-1].height - cardHeight; 
                                if(firstGapY > intervalY){
                                    gapYArr.push(firstGapY);
                                }else{
                                    continue;
                                }
                                gapYArr.push(firstGapY);
                            }                           
                            let minGapY = Math.min(...gapYArr);
                            if(minGapY > intervalY){                             
                                for(let item of sequentNodes){
                                    nodes[nodes.indexOf(item)].height += (minGapY - intervalY); 
                                }
                            }
                        }
                    }

                    //下半子节点
                    let bottomSons = sons.filter(n=>n.height > node.height + (cardHeight + intervalY)/2);
                    for(let j=0;j<bottomSons.length;j++){
                        let gapYArr:number[] = [];                         
                        let sequentNodes = nodes.filter(n=>n.IDStr.startsWith(bottomSons[j].IDStr) && n.ID.startsWith(bottomSons[j].ID));                        
                        let maxLen =  Math.max(...sequentNodes.map(n=>n.IDArr.length));
                        for(let k=bottomSons[j].IDArr.length;k<=maxLen;k++){
                            let temLayerNodes = sequentNodes.filter(n=>n.IDArr.length === k);
                            
                            let minHeightNode = temLayerNodes.find(n=>n.height == Math.min(...temLayerNodes.map(n=>n.height)));
                            if(typeof minHeightNode !== 'undefined'){                                
                                let columnNodes = nodes.filter(n=>n.IDArr.length === k);
                                let previousNodeIndex = columnNodes.indexOf(minHeightNode) - 1;
                                let previousNode = columnNodes[previousNodeIndex]; 
                                if(typeof previousNode !== 'undefined'){                                    
                                    let gapY =  minHeightNode.height - previousNode.height - cardHeight;
                                    if(gapY >= intervalY){
                                        gapYArr.push(gapY);
                                    }                               
                                }
                            }
                        }                        
                        if(gapYArr.length > 0){
                            if(j==0){
                                let firstGapY = bottomSons[0].height - node.height - (cardHeight-intervalY)/2;                        
                                if(firstGapY > intervalY){
                                    gapYArr.push(firstGapY);
                                }else{
                                    continue;
                                }
                                gapYArr.push(firstGapY);
                            }               
                            let minGapY = Math.min(...gapYArr);
                            if(minGapY > intervalY){                             
                                for(let item of sequentNodes){
                                    nodes[nodes.indexOf(item)].height -= (minGapY - intervalY); 
                                }
                            }
                        }
                    }
                }
            }            
        }        
    }

    async generateCanvasStrGit(){
        const cardWidth = this.plugin.settings.cardWidth;
        const cardHeight = this.plugin.settings.cardHeight;
        const intervalX = cardWidth/4;
        const intervalY =  cardHeight/4;

        let gitBranches = this.allGitBranch.filter(n=>n.branchTab === this.plugin.settings.BranchTab)[0].gitBranches;

        gitBranches.sort((a, b) => a.order - b.order);
        for(let i=1; i<gitBranches.length;i++){
            
            for(let j=i-1;j>=0;j--){
                
                let node = gitBranches[j].nodes.find(n=>n.ID === gitBranches[i].branchPoint.ID && n.IDStr === gitBranches[i].branchPoint.IDStr)

                if(node !== undefined){
                    let index = gitBranches[j].nodes.indexOf(node);
                    gitBranches[i].positionX = gitBranches[j].positionX + (cardWidth + intervalX) * (index + 1);
                    break;
                }
            }                    
        }
        
        let canvasNodeStr:string = "";
        let canvasEdgeStr:string = "";

        for(let branch of gitBranches){
    
            for(let i=0;i<branch.nodes.length;i++){                
                canvasNodeStr = canvasNodeStr + `
                {"id":"${branch.nodes[i].randomId}","x":${branch.positionX + (cardWidth+intervalX)*i},"y":${(cardHeight+intervalY)*branch.order},"width":${cardWidth},"height":${cardHeight},"type":"file","file":"${branch.nodes[i].file.path}"${this.getCanvasCardSetting(branch.nodes[i].file)}},`
            }

            for(let i=1;i<branch.nodes.length;i++){
                canvasEdgeStr = canvasEdgeStr + `
                {"id":"${random(16)}","fromNode":"${branch.nodes[i-1].randomId}","fromSide":"right","toNode":"${branch.nodes[i].randomId}","toSide":"left"${this.getCanvasArrowSetting()}},`
            }

            if(gitBranches.indexOf(branch) > 0){
                canvasEdgeStr = canvasEdgeStr + `
                {"id":"${random(16)}","fromNode":"${branch.branchPoint.randomId}","fromSide":"bottom","toNode":"${branch.nodes[0].randomId}","toSide":"left"${this.getCanvasArrowSetting()}},`
            }        
        }
        if(canvasNodeStr.length > 0 ){
            canvasNodeStr = canvasNodeStr.slice(0,-1);
        }
        if(canvasEdgeStr.length > 0 ){
            canvasEdgeStr = canvasEdgeStr.slice(0,-1);
        }
        this.fileContent = `{
        "nodes":[${canvasNodeStr}
        ],
        "edges":[${canvasEdgeStr}
	    ]
        }`;
    }

    async exportToCanvas(){
        
        let targetfile:any;
        let filePath:string = "";
        if(this.plugin.settings.canvasFilePath.endsWith(".canvas")){
            filePath = this.plugin.settings.canvasFilePath;
            targetfile = this.app.vault.getAbstractFileByPath(filePath);
            if(targetfile && targetfile instanceof TFile){
                await this.app.vault.modify(targetfile, this.fileContent); 
            }
        }

        if(!(targetfile instanceof TFile)){
            if(filePath == ""){
                filePath = `${moment().format("YYYY-MM-DD HH.mm.ss")}.canvas`;                
            }
            new Notice("create new canvas file: " + filePath);
            targetfile = await this.app.vault.create(filePath, this.fileContent);
        }

        if(targetfile instanceof TFile){
            let leaf = this.app.workspace.getLeavesOfType("canvas").filter(l => l.getDisplayText() == targetfile.basename);
            
            if(leaf.length > 0){
                this.app.workspace.revealLeaf(leaf[0]);
            }else{
                await this.app.workspace.openLinkText("",targetfile.path);
            }
        }

        this.fileContent = '';
    }

    async branchGrowing(){

        await this.hideBranchElements();

        let sec:number= 500;
        for(let node of this.plugin.tableArr){            
            
            window.setTimeout(() => {
                let nodeG = this.playStatus.nodeGArr.find(n=>n.id.includes(`-svg-flowchart-${node.position}`));
                if(nodeG){
                    nodeG.removeClass('zk-hidden');
                }
                let line = this.playStatus.lines.find(n=>n.id.split('_')[2] == node.position.toString());
                if(line){                
                    line.removeClass('zk-hidden');
                }
            }, sec);

            sec = sec + 500;
        }
        
    }

    async branchGrowingGit(){

        await this.hideBranchElements();
        
        let sec:number= 500;
        for(let i=0;i<this.playStatus.nodeGArr.length;i++){            
            
            window.setTimeout(async () => {
                this.playStatus.current = i; 
                await this.branchPlayingGit()
            }, sec);

            sec = sec + 500;
        }
    }

    async hideBranchElements(){
        
        this.playStatus.nodeGArr.forEach((item) => {
            item.addClass('zk-hidden');
        })
        this.playStatus.lines.forEach((item) => {
            item.addClass('zk-hidden');
        })
        this.playStatus.labels.forEach((item) => {
            item.addClass('zk-hidden');
        })

        await this.toggleTagGit(true);
    }

    async branchPlaying(){
        let split = this.playStatus.current+1;
        let showNodes = this.plugin.tableArr.slice(0, split);
        let hideNodes = this.plugin.tableArr.slice(split);
        
        for(let node of showNodes){
            
            let nodeG = this.playStatus.nodeGArr.find(n=>n.id.includes(`-svg-flowchart-${node.position}`));
            if(nodeG){
                nodeG.removeClass('zk-hidden');
            }
            let line = this.playStatus.lines.find(n=>n.id.split('_')[2] == node.position.toString());
            if(line){                
                line.removeClass('zk-hidden');
            }
        }
        
        for(let node of hideNodes){
            
            let nodeG = this.playStatus.nodeGArr.find(n=>n.id.includes(`-svg-flowchart-${node.position}`));
            if(nodeG){
                nodeG.addClass('zk-hidden');
            }
            let line = this.playStatus.lines.find(n=>n.id.split('_')[2] == node.position.toString());
            if(line){                
                line.addClass('zk-hidden');
            }
        }
    }

    async branchPlayingGit(){

        let split = this.playStatus.current+1;

        for(let el of this.playStatus.nodeGArr.slice(0,split)){
            el.removeClass('zk-hidden');
        }
        for(let el of this.playStatus.lines.slice(0,split-1)){
            el.removeClass('zk-hidden');
        }
        for(let el of this.playStatus.labels.slice(0,split)){
            el.removeClass('zk-hidden');            
        }

        for(let el of this.playStatus.nodeGArr.slice(split)){
            el.addClass('zk-hidden');
        }
        for(let el of this.playStatus.lines.slice(split-1)){
            el.addClass('zk-hidden');
        }
        for(let el of this.playStatus.labels.slice(split)){
            el.addClass('zk-hidden');
        } 

        let indexPos = this.allGitBranch[this.plugin.settings.BranchTab].indexNode.gitNodePos;

        if(indexPos >= split){
            await this.toggleTagGit(true);
        }else{
            await this.toggleTagGit(false);
        }
    }

    async toggleTagGit(toggle:boolean){

        const indexMermaid = document.getElementById(`zk-index-mermaid-${this.plugin.settings.BranchTab}`)
        if(!indexMermaid) return;

        let polygonEls = indexMermaid.querySelectorAll("polygon");
        if(polygonEls.length>0){
            if(toggle){
                let nextEl1 = polygonEls[0].nextElementSibling
                polygonEls[0].addClass('zk-hidden');
                if(nextEl1){
                    nextEl1.addClass('zk-hidden');
                    let nextEl2 = nextEl1.nextElementSibling;
                    if(nextEl2){
                        nextEl2.addClass('zk-hidden');
                    }
                }
                
            }else{
                let nextEl1 = polygonEls[0].nextElementSibling
                polygonEls[0].removeClass('zk-hidden');
                if(nextEl1){
                    nextEl1.removeClass('zk-hidden');
                    let nextEl2 = nextEl1.nextElementSibling;
                    if(nextEl2){
                        nextEl2.removeClass('zk-hidden');
                    }
                }                
            }
        }
    }

    async addFoldIcon(indexMermaid:HTMLElement){
        const rects =  indexMermaid.getElementsByTagName('rect');
        let rectArr:SVGRectElement[] = [];
        Array.from(rects).forEach(item=>{
            if(item.classList.contains("label-container")){
                rectArr.push(item)
            }
        })
        
        rectArr.forEach(item=>{
            const circleX = Number(item.getAttr("x")) + Number(item.getAttr("width"));
            const circleY = Number(item.getAttr("y")) + Number(item.getAttr("height"))/2;
            const newCircle = document.createElementNS("http://www.w3.org/2000/svg", "circle");
            newCircle.setAttr('cx', circleX);
            newCircle.setAttr('cy', circleY);
            newCircle.setAttr('r', 8); 
            
            if(item.parentElement){

                let nodePosStr = item.parentElement.id.split('-')[1];
                let node = this.plugin.MainNotes.filter(n => n.position == Number(nodePosStr))[0];
                            
                if(this.plugin.settings.FoldNodeArr.filter(n =>
                    (n.nodeIDstr == node.IDStr) && (n.graphID == indexMermaid.id)).length === 0)
                    {
                        newCircle.addClass('zk-fold-yellow'); 
                    }else{
                        newCircle.addClass('zk-fold-green');
                    }
                
                item.parentElement.insertAfter(newCircle, item.nextSibling);
                    
                newCircle.addEventListener("click", async(event:MouseEvent)=>{
                    
                    const clickNode: FoldNode = {
                        graphID: indexMermaid.id,
                        nodeIDstr: node.IDStr,
                        nodeID: node.ID,
                        position: node.position,
                    }; 
                    
                    if(this.plugin.settings.FoldNodeArr.filter(n =>
                        (n.nodeIDstr == node.IDStr) && (n.graphID == indexMermaid.id)).length === 0)
                        {
                            this.plugin.settings.FoldNodeArr.push(clickNode);
                        }else{
                            let index = this.plugin.settings.FoldNodeArr.findIndex(
                                item => (item.graphID === clickNode.graphID) && (item.nodeIDstr === clickNode.nodeIDstr));
                            if(index !== -1){
                                this.plugin.settings.FoldNodeArr.splice(index, 1);
                            }
                        }
                    
                    if(event.ctrlKey && newCircle.hasClass('zk-fold-green')){
                        
                        this.plugin.settings.FoldNodeArr = this.plugin.settings.FoldNodeArr.filter(
                            n=>!(n.nodeIDstr.startsWith(clickNode.nodeIDstr) && n.nodeID.startsWith(clickNode.nodeID) && (n.graphID == clickNode.graphID))
                        )   
                    }  
                    
                    event.stopPropagation();     
                    await this.refreshBranchMermaid();           
                })
                
                newCircle.addEventListener("touchend", async(event:TouchEvent)=>{
                    
                    const clickNode: FoldNode = {
                        graphID: indexMermaid.id,
                        nodeIDstr: node.IDStr,
                        nodeID: node.ID,
                        position: node.position,
                    }; 
                    
                    if(this.plugin.settings.FoldNodeArr.filter(n =>
                        (n.nodeIDstr == node.IDStr) && (n.graphID = indexMermaid.id)).length === 0)
                        {
                            this.plugin.settings.FoldNodeArr.push(clickNode);
                        }else{
                            let index = this.plugin.settings.FoldNodeArr.findIndex(
                                item => (item.graphID === clickNode.graphID) && (item.nodeIDstr === clickNode.nodeIDstr));
                            if(index !== -1){
                                this.plugin.settings.FoldNodeArr.splice(index, 1);
                            }
                        }
    
                    event.stopPropagation();
                    await this.refreshBranchMermaid();           
                })
                
            }

        })
    }

    getCanvasCardSetting(file:TFile){
        
        let cardSetting:string = ",";
        let subpath = this.plugin.settings.canvasSubpath;
        if(subpath !== "" && file.extension === "md"){
            let headings = this.app.metadataCache.getFileCache(file)?.headings
            if(headings){
                let heading:HeadingCache|undefined = undefined;
                if(this.plugin.settings.headingMatchMode === 'regex'){
                    try {
                        const pattern = new RegExp(subpath);
                        heading = headings.find(h => pattern.test(h.heading));
                    } catch {
                        
                    }
                }else{
                    heading = headings.find(h => h.heading === subpath) || headings.find(h => h.heading.includes(subpath));
                }
                
                if(heading){
                    cardSetting = cardSetting + `"subpath":"#${heading.heading}",`
                }
            }            
        }
        if(this.plugin.settings.canvasCardColor !== "#C0C0C0"){
            cardSetting = cardSetting + `"color":"${this.plugin.settings.canvasCardColor}",`
        }

        return cardSetting.slice(0,-1)
    }

    getCanvasArrowSetting(){

        let arrowSetting:string = ","
        if(this.plugin.settings.canvasArrowColor !== "#C0C0C0"){
            arrowSetting = arrowSetting + `"color":"${this.plugin.settings.canvasArrowColor}",`
        }
        return arrowSetting.slice(0,-1)
    }

    async onClose() {
        await this.plugin.saveData(this.plugin.settings);
    }
}