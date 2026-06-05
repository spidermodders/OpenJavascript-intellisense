// ================================================================
// OpenJS Global Type Definitions
// ================================================================

declare namespace $ {

  interface DialogApiService {
    create(player: Player): DialogObject;
  }
  interface DialogObject {
    title(text: string): this;
    setTitle(text: string): this;
    columns(count: number): this;
    canCloseWithEscape(value: boolean): this;
    bodyMessage(id: string, text: string): this;
    setBodyMessage(id: string, text: string): this;
    textInput(id: string, label: string, initial?: string): this;
    rangeInput(id: string, label: string, initial?: number, min?: number, max?: number, step?: number): this;
    boolInput(id: string, label: string, initial?: boolean): this;
    item(id: string, itemStack: ItemStack, description?: string): this;
    setItem(id: string, itemStack: ItemStack, description?: string): this;
    baseButton(id: string, label: string): DialogButtonBuilder;
    urlButton(id: string, label: string, url: string): DialogButtonBuilder;
    confirmButtons(yesId: string, yesLabel: string, noId: string, noLabel: string): this;
    exitButton(label: string): DialogButtonBuilder;
    setButtonText(id: string, text: string): this;
    get(id: string): any;
    onEvent(handler: (event: DialogEvent) => void): this;
    show(): this;
    close(): void;
    destroy(): void;
  }
  interface DialogButtonBuilder {
    width(w: number): DialogObject;
  }
  interface DialogEvent {
    readonly type: "button" | "input" | "closed";
    readonly id: string;
    readonly value: any;
    read(key: string): any;
    get(id: string): any;
    setCancelled(cancelled?: boolean): void;
    isCancelled(): boolean;
  }

  interface FileManagerService {
    fileExists(relativePath: string): boolean;
    read(relativePath: string): string | null;
    write(relativePath: string, data: string): { success: boolean; error?: string };
    createFile(relativePath: string): JavaFile | null;
    createFolder(relativePath: string): { success: boolean; error?: string };
    getFile(relativePath: string): JavaFile | null;
    getPath(file: JavaFile): string | null;
    removeFile(relativePath: string): boolean;
    getFolder(relativePath: string): JavaFile | null;
    removeFolder(relativePath: string): boolean;
    getFiles(folderPath: string): JavaFile[];
    listenOnPath(
      relativePath: string,
      listenerType: "ENTRY_CREATE" | "ENTRY_DELETE" | "ENTRY_MODIFY",
      handler: (file: JavaFile, eventKind: string) => void
    ): FileListenerHandle | null;
    clearFileListeners(): void;
  }
  interface FileListenerHandle {
    disconnect(): void;
  }

  interface InventoryApiService {
    createItem(data: { id: string; amount?: number; name?: string; lore?: string[] }): ItemStack;
    setItemLore(item: ItemStack, lore: string[]): void;
    setItemName(item: ItemStack, name: string): void;
    constructInventory(type: string, title: string): InventoryUI;
  }
  interface InventoryUI {
    onLeftClick(handler: (player: Player, slot: number, event: InventoryClickEvent) => void): void;
    onRightClick(handler: (player: Player, slot: number, event: InventoryClickEvent) => void): void;
    onItemPlaced(handler: (player: Player, slot: number, event: InventoryClickEvent) => void): void;
    onClosed(handler: (player: Player, event: InventoryCloseEvent) => void): void;
    getInventory(): Inventory;
    setSize(size: number): void;
    setTitle(title: string): void;
    setSlot(slot: number, item: ItemStack | null): void;
    getSlot(slot: number): ItemStack | null;
    show(player: Player): void;
    hide(player: Player): void;
    destroy(): void;
    copy(): InventoryUI;
  }

  interface PlaceholderApiService {
    registerPlaceholder(placeholderPrefix: string, handler: { onRequest: (player: Player, identifier: string) => string }): void;
    unregisterPlaceholder(placeholderPrefix: string): void;
    parseString(player: Player, text: string): string;
  }

  interface ProtocolLibService {
    registerListener(priority: string, handler: { onSend?(event: PacketEvent): void; onReceive?(event: PacketEvent): void }, packetTypes: string[]): PacketListenerHandle;
    unregisterListener(handle: PacketListenerHandle): void;
    createPacket(packetType: string): any;
    sendServerPacket(player: Player, packet: any): void;
    broadcastServerPacket(packet: any, sourcePlayer?: Player, rangeInBlocks?: number): void;
  }
  interface PacketEvent {
    getPacket(): any;
    getPacketType(): { name(): string };
    getPlayer(): Player;
    isCancelled(): boolean;
    setCancelled(cancelled: boolean): void;
  }
  interface PacketListenerHandle {
    remove(): void;
  }

  interface JavaFile {
    getName(): string;
    getPath(): string;
  }
  interface JavaList<T> {
    get(index: number): T;
    size(): number;
  }
  interface JavaListener {}
  interface CommandSender {
    sendMessage(message: string): void;
    getLocation?: () => any;
  }
  interface Player extends CommandSender {
    getUniqueId(): { toString(): string };
    getWorld(): { getPlayers(): JavaList<Player> };
  }
  interface Entity {
    getEntityId(): number;
    getUniqueId(): { toString(): string };
    addPassenger(entity: Entity): void;
    removePassenger(entity: Entity): void;
  }
  interface ItemStack {
    getItemMeta(): any;
    setItemMeta(meta: any): void;
  }
  interface Inventory {}
  interface InventoryClickEvent {
    isCancelled(): boolean;
    setCancelled(cancelled: boolean): void;
    getSlot(): number;
    getCurrentItem(): ItemStack | null;
  }
  interface InventoryCloseEvent {
    getPlayer(): Player;
  }
  interface Latch {
    readonly invoked: boolean;
    invoke(value?: any): void;
    wait(): any;
    listen(fn: (value: any) => void): void;
    fire(value?: any): void;
    connect(fn: (value: any) => void): void;
    destroy(): void;
  }
}

// ================================================================
// Globals
// ================================================================

declare function importClass(className: string): any;
declare function importLib(libPath: string): void;

declare function getMethod(javaClass: any, methodName: string, paramClassNames: string[]): any;
declare function getMethods(javaClass: any): void;

declare function setShared(key: string, value: any): void;
declare function getShared(key: string): any;

declare function toJavaList<T = any>(array: T[]): $.JavaList<T>;
declare function toArray(javaArray: any): any[];

declare function registerEvent(eventClassName: string, handler: (event: any) => void): $.JavaListener | null;
declare function unregisterEvent(listener: $.JavaListener): void;

declare function addCommand(
    commandName: string,
    handler: {
        onCommand(sender: $.CommandSender, args: string[]): void;
        onTabComplete?(sender: $.CommandSender, args: string[]): string[] | $.JavaList<string>;
    },
    permission?: string | null
): void;
declare function removeCommand(commandName: string): void;

declare function requireScript(relativePath: string): any;
declare function LoadScript(scriptPath: string): void;
declare function UnloadScript(scriptPath: string): void;

declare const log: {
    info(message: string): void;
    warn(message: string): void;
    error(message: string): void;
};

declare const script: {
    readonly Name: string;
    readonly RelativePath: string;
    readonly File: $.JavaFile;
    readonly MainFolder: $.JavaFile;
};

declare const Services: {
    get(name: "DialogApi"): $.DialogApiService;
    get(name: "FileManager"): $.FileManagerService;
    get(name: "InventoryApi"): $.InventoryApiService;
    get(name: "PlaceholderApi"): $.PlaceholderApiService;
    get(name: "ProtocolLib"): $.ProtocolLibService;
    get(name: string): any;
};

declare const DiskApi: {
    loadFile(path: string, async: boolean, global: boolean): void;
    saveFile(path: string, async: boolean, global: boolean): void;
    getVar(fileName: string, key: string, fallback: any, global: boolean): any;
    setVar(fileName: string, key: string, value: any, global: boolean): void;
};

declare const task: {
    spawn(fn: () => void): any;
    main(fn: () => void): any;
    entitySchedule(entity: $.Entity, fn: () => void): any;
    thread(fn: () => void): any;
    delay(seconds: number, fn: () => void): any;
    repeat(delaySeconds: number, periodTicks: number, fn: () => void): any;
    cancel(taskId: any): void;
    wait(seconds: number): void;
    waitForScript(scriptName: string): void;
    waitForPlugin(pluginName: string): void;
    bindToUnload(fn: () => void): void;
    threadType(): "MAIN" | "THREAD" | "POOL";
    latch(): $.Latch;
};