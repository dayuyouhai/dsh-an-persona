
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const OUT = join(ROOT, 'assets', 'geo', 'districts')
const BASE = 'https://geo.datav.aliyun.com/areas_v3/bound'
const SOURCE = 'DataV GeoAtlas 行政区划边界'
const COORDINATE = 'GCJ-02'

const args = new Map(process.argv.slice(2).map((arg) => {
  const [key, value] = arg.split('=')
  return [key.replace(/^--/u, ''), value]
}))
const ONLY = args.get('only')
const TOL = Number(args.get('tol') ?? 0.004)
const IF_MISSING = process.argv.includes('--if-missing')
const BEST_EFFORT = process.argv.includes('--best-effort')
const MUNICIPALITIES = new Set([110000, 120000, 310000, 500000, 810000, 820000])
const SKIP_NAMES = /(?:省直辖县级行政区划|市辖区)/u

function url(adcode) {
  return `${BASE}/${adcode}_full.json`
}

async function fetchJson(adcode, optional = false) {
  const target = url(adcode)
  for (let attempt = 1; attempt <= 4; attempt += 1) {
    try {
      const response = await fetch(target, { signal: AbortSignal.timeout(30_000) })
      if (response.status === 404) {
        if (optional) return undefined
        throw new Error(`404: ${target}`)
      }
      if (!response.ok) throw new Error(`${response.status}: ${target}`)
      return await response.json()
    } catch (error) {
      if (attempt === 4) {
        if (optional) return undefined
        throw error
      }
      await new Promise((resolveDelay) => setTimeout(resolveDelay, 500 * attempt))
    }
  }
  return undefined
}

function ringsOf(geometry) {
  if (!geometry || typeof geometry !== 'object') return []
  if (geometry.type === 'Polygon') return [geometry.coordinates]
  if (geometry.type === 'MultiPolygon') return geometry.coordinates
  return []
}

function ringArea(ring) {
  let area = 0
  for (let index = 0; index + 1 < ring.length; index += 1) {
    area += ring[index][0] * ring[index + 1][1] - ring[index + 1][0] * ring[index][1]
  }
  return area / 2
}

function squareDistance(point, start, end) {
  let x = start[0]
  let y = start[1]
  let dx = end[0] - x
  let dy = end[1] - y
  if (dx !== 0 || dy !== 0) {
    const t = ((point[0] - x) * dx + (point[1] - y) * dy) / (dx * dx + dy * dy)
    if (t > 1) {
      x = end[0]
      y = end[1]
    } else if (t > 0) {
      x += dx * t
      y += dy * t
    }
  }
  dx = point[0] - x
  dy = point[1] - y
  return dx * dx + dy * dy
}

function simplifyStep(points, first, last, tolerance, output) {
  let maxDistance = tolerance * tolerance
  let index = -1
  for (let cursor = first + 1; cursor < last; cursor += 1) {
    const distance = squareDistance(points[cursor], points[first], points[last])
    if (distance > maxDistance) {
      index = cursor
      maxDistance = distance
    }
  }
  if (index !== -1) {
    simplifyStep(points, first, index, tolerance, output)
    simplifyStep(points, index, last, tolerance, output)
  } else {
    output.push(points[first], points[last])
  }
}

function simplifyRing(ring, tolerance) {
  if (!Array.isArray(ring) || ring.length < 4) return undefined
  const closed = ring[0][0] === ring[ring.length - 1][0] && ring[0][1] === ring[ring.length - 1][1]
  const points = closed ? ring.slice(0, -1) : ring.slice()
  if (points.length < 3) return undefined
  const output = []
  simplifyStep(points, 0, points.length - 1, tolerance, output)
  const first = output.shift()
  const last = output[output.length - 1]
  if (first !== undefined && (last === undefined || first[0] !== last[0] || first[1] !== last[1])) {
    output.unshift(first)
  }
  if (last !== undefined) output.push(last)
  const rounded = output.map(([lon, lat]) => [Math.round(lon * 1e5) / 1e5, Math.round(lat * 1e5) / 1e5])
  return rounded.length >= 4 ? rounded : undefined
}

function simplifyGeometry(geometry, tolerance) {
  const polygons = []
  for (const polygon of ringsOf(geometry)) {
    const rings = polygon.map((ring) => simplifyRing(ring, tolerance)).filter(Boolean)
    if (rings.length === 0) continue
    if (Math.abs(ringArea(rings[0])) < 1e-6) continue
    polygons.push(rings)
  }
  if (polygons.length === 0) return undefined
  if (polygons.length === 1 && geometry.type === 'Polygon') {
    return { type: 'Polygon', coordinates: polygons[0] }
  }
  return { type: 'MultiPolygon', coordinates: polygons }
}

function bboxOf(features) {
  const box = [Infinity, Infinity, -Infinity, -Infinity]
  const visit = (value) => {
    if (!Array.isArray(value)) return
    if (typeof value[0] === 'number' && typeof value[1] === 'number') {
      box[0] = Math.min(box[0], value[0])
      box[1] = Math.min(box[1], value[1])
      box[2] = Math.max(box[2], value[0])
      box[3] = Math.max(box[3], value[1])
      return
    }
    for (const child of value) visit(child)
  }
  for (const feature of features) visit(feature.geometry?.coordinates)
  return box.every(Number.isFinite) ? box : undefined
}

function centerOf(feature) {
  const center = feature.properties?.center
  if (Array.isArray(center) && center.length === 2 && center.every(Number.isFinite)) return center
  
  const coordinates = ringsOf(feature.geometry)[0]?.[0] ?? []
  if (coordinates.length === 0) return undefined
  let lon = 0
  let lat = 0
  for (const point of coordinates) {
    lon += point[0]
    lat += point[1]
  }
  return [lon / coordinates.length, lat / coordinates.length]
}

function districtFeature(feature, fallbackName, fallbackAdcode) {
  const name = String(feature.properties?.name ?? fallbackName).trim()
  if (name === '' || SKIP_NAMES.test(name)) return undefined
  const geometry = simplifyGeometry(feature.geometry, TOL)
  if (geometry === undefined) return undefined
  const adcode = Number(feature.properties?.adcode) || fallbackAdcode
  const center = centerOf(feature)
  return {
    type: 'Feature',
    properties: { adcode, name, ...(center === undefined ? {} : { center }) },
    geometry,
  }
}

async function collectCity(city, provinceName) {
  const adcode = Number(city.properties?.adcode)
  const name = String(city.properties?.name ?? '').trim()
  if (!Number.isInteger(adcode) || name === '' || SKIP_NAMES.test(name)) return undefined
  let children = []
  if (MUNICIPALITIES.has(adcode) || Number(city.properties?.childrenNum) > 0) {
    const full = await fetchJson(adcode, true)
    children = Array.isArray(full?.features) ? full.features : []
  }
  if (children.length === 0) children = [city]
  const districts = []
  for (const child of children) {
    const district = districtFeature(child, name, adcode)
    if (district !== undefined) districts.push(district)
  }
  if (districts.length === 0) {
    const district = districtFeature(city, name, adcode)
    if (district !== undefined) districts.push(district)
  }
  if (districts.length === 0) return undefined
  const fileName = `${adcode}.json`
  const box = bboxOf(districts)
  const center = centerOf(city)
  return {
    index: {
      adcode,
      name,
      province: provinceName,
      ...(center === undefined ? {} : { center }),
      ...(box === undefined ? {} : { bbox: box }),
      count: districts.length,
    },
    fileName,
    payload: {
      type: 'FeatureCollection',
      properties: { adcode, name, province: provinceName, coordinate: COORDINATE, source: SOURCE },
      features: districts,
    },
  }
}

async function districtSetComplete() {
  try {
    const index = JSON.parse(await readFile(join(OUT, 'index.json'), 'utf8'))
    if (!Array.isArray(index.cities) || index.cities.length === 0) return false
    return index.cities.every((city) => existsSync(join(OUT, `${city.adcode}.json`)))
  } catch {
    return false
  }
}

async function main() {
  if (IF_MISSING && await districtSetComplete()) {
    console.log('区县索引已存在，跳过生成')
    return
  }
  await mkdir(OUT, { recursive: true })
  const country = await fetchJson(100000)
  const provinces = country.features.filter((feature) => !SKIP_NAMES.test(String(feature.properties?.name ?? '')))
  const cities = []
  const writes = []
  const queue = [...provinces]
  const workers = Array.from({ length: 6 }, async () => {
    while (queue.length > 0) {
      const province = queue.shift()
      const provinceAdcode = Number(province.properties?.adcode)
      const provinceName = String(province.properties?.name ?? '')
      if (ONLY !== undefined && String(provinceAdcode) !== ONLY) {
        
      }
      let cityFeatures = []
      if (MUNICIPALITIES.has(provinceAdcode)) {
        if (ONLY !== undefined && String(provinceAdcode) !== ONLY) continue
        const municipal = await collectCity({ ...province, properties: { ...province.properties, childrenNum: 1 } }, provinceName)
        if (municipal !== undefined) {
          cities.push(municipal.index)
          writes.push(municipal)
        }
        continue
      }
      const full = await fetchJson(provinceAdcode, true)
      cityFeatures = Array.isArray(full?.features) ? full.features : []
      for (const city of cityFeatures) {
        if (ONLY !== undefined && String(city.properties?.adcode) !== ONLY) continue
        const collected = await collectCity(city, provinceName)
        if (collected !== undefined) {
          cities.push(collected.index)
          writes.push(collected)
        }
      }
    }
  })
  await Promise.all(workers)
  cities.sort((left, right) => left.adcode - right.adcode)
  writes.sort((left, right) => left.index.adcode - right.index.adcode)
  await writeFile(join(OUT, 'index.json'), JSON.stringify({
    version: 1,
    coordinate: COORDINATE,
    source: SOURCE,
    generatedAt: new Date().toISOString(),
    cities,
  }), 'utf8')
  for (const item of writes) {
    await writeFile(join(OUT, item.fileName), JSON.stringify(item.payload), 'utf8')
  }
  const bytes = writes.reduce((sum, item) => sum + Buffer.byteLength(JSON.stringify(item.payload)), 0)
  console.log(`区县索引：${writes.length} 市，${(bytes / 1024 / 1024).toFixed(2)} MB，tol=${TOL}`)
}

main().catch((error) => {
  console.error(error)
  if (BEST_EFFORT) {
    console.warn('区县索引生成失败；保留市级定位，天气码表不受影响')
    return
  }
  process.exitCode = 1
})
