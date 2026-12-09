# 区县离线边界

这个目录是天气自动定位用的离线数据，随包发布，运行时只读当前市的文件：

- `index.json`：全国市级导航（名称、bbox、中心），约 55 KB。
- `<adcode>.json`：一个市的区县多边形，按市拆开，切市才加载。

数据源：阿里云 DataV GeoAtlas 行政区划边界（省份 → 市 → 区县），坐标系是
GCJ-02。浏览器定位给的是 WGS-84，`src/core/admin_geo.ts` 在点面判断前统一转换，
不能把 WGS-84 坐标直接丢进这些多边形。

边界只用于「当前在哪个区县」和天气查询，不用于面积计算；生成时用
Douglas-Peucker 简化，天气定位够用，不代表测绘精度。

数据直接打进 npm 包，安装阶段不跑任何脚本；`scripts/gen-district-geo.mjs`
只用于维护更新：

```bash
node scripts/gen-district-geo.mjs --if-missing
```

更新边界后重新生成、随包发布；运行时只读结果，不访问网络。
