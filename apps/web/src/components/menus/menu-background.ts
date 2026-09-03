// 菜单背景图处理：上传的 dataURL 按所选滤镜烘焙（canvas ctx.filter 与
// CSS filter 同语法），并限制最长边 1080，输出 JPEG dataURL 存入
// background_image_url。v0 单用户，不上传后端。

export const MENU_FILTERS = [
  { key: "none", label: "原图", css: "none" },
  { key: "grayscale", label: "黑白", css: "grayscale(1)" },
  { key: "warm", label: "暖调", css: "sepia(.45)" },
  { key: "film", label: "胶片", css: "contrast(1.15) saturate(1.15)" },
  { key: "lowsat", label: "低饱和", css: "saturate(.45)" },
] as const;

export type MenuFilterKey = (typeof MENU_FILTERS)[number]["key"];

const MAX_EDGE = 1080;

export function applyImageFilter(
  dataUrl: string,
  filterCss: string,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new window.Image();
    img.onload = () => {
      const scale = Math.min(1, MAX_EDGE / Math.max(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        reject(new Error("当前浏览器不支持图片处理"));
        return;
      }
      ctx.filter = filterCss;
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL("image/jpeg", 0.85));
    };
    img.onerror = () => reject(new Error("图片读取失败，请换一张试试"));
    img.src = dataUrl;
  });
}
