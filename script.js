
import { MapController } from './map_controller.js';

'use strict';

const loggingPrefix = '[真实世界地图]';
const parentWin = typeof window.parent !== 'undefined' ? window.parent : window;

let SillyTavern_Context, jQuery_API;

// 检查SillyTavern的核心API是否准备就绪
function areCoreApisReady() {
    SillyTavern_Context = (parentWin.SillyTavern && parentWin.SillyTavern.getContext) ? parentWin.SillyTavern.getContext() : null;
    jQuery_API = parentWin.jQuery;

    return !!(SillyTavern_Context && jQuery_API && typeof jQuery_API.fn.append === 'function');
}

// 主初始化函数
async function mainInitialize() {
    console.log(`%c${loggingPrefix} 核心API已就绪。正在初始化扩展...`, 'color: #1a73e8; font-weight: bold;');
    
    try {
        // 使用 import.meta.url 动态计算 panel.html 的绝对路径，这是最可靠的方法
        const panelUrl = new URL('panel.html', import.meta.url);
        console.log(`%c${loggingPrefix} 正在从路径加载UI面板: ${panelUrl}`, 'color: #1a73e8;');

        const response = await fetch(panelUrl);
        if (!response.ok) {
            throw new Error(`无法获取 panel.html。状态: ${response.status}`);
        }
        const panelHtml = await response.text();
        
        jQuery_API(parentWin.document.body).append(panelHtml);
        console.log(`%c${loggingPrefix} UI面板已成功注入DOM。`, 'color: #4CAF50; font-weight: bold;');

        // 创建切换按钮
        const toggleButtonHtml = `
            <div id="rwm-toggle-btn" title="真实世界地图">
                <i class="fas fa-map-marked-alt"></i>
            </div>`;
        jQuery_API(parentWin.document.body).append(toggleButtonHtml);

        // 初始化控制器
        new MapController({
            parentWindow: parentWin,
            jQuery: jQuery_API,
            context: SillyTavern_Context
        });

        console.log(`%c${loggingPrefix} 扩展初始化完成。`, 'color: #4CAF50; font-weight: bold;');

    } catch (error) {
        console.error(`%c${loggingPrefix} 扩展初始化过程中发生严重错误:`, 'color: #d93025; font-weight: bold;', error);
        if (parentWin.toastr) {
            parentWin.toastr.error('真实世界地图扩展加载失败，请检查控制台获取详细信息。', '错误');
        }
    }
}

// 使用定时器轮询，直到核心API准备好
let apiReadyInterval = setInterval(() => {
    if (areCoreApisReady()) {
        clearInterval(apiReadyInterval);
        mainInitialize();
    }
}, 100);
