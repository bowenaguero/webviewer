export const LINK_DISTANCE = 150;
const MAX_NODES = 70;
const AREA_PER_NODE = 13000;
const HOT_RATIO = 0.12;
const MARGIN = 20;

export function nodeCountFor(width, height) {
  return Math.min(MAX_NODES, Math.round((width * height) / AREA_PER_NODE));
}

export function createField(width, height, count, random = Math.random) {
  return Array.from({ length: count }, () => {
    const angle = random() * Math.PI * 2;
    const speed = 5 + random() * 9;
    return {
      x: random() * width,
      y: random() * height,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      r: 1 + random() * 1.2,
      hot: random() < HOT_RATIO,
    };
  });
}

export function stepField(nodes, width, height, dt) {
  for (const node of nodes) {
    node.x += node.vx * dt;
    node.y += node.vy * dt;
    if (node.x < -MARGIN) node.x = width + MARGIN;
    else if (node.x > width + MARGIN) node.x = -MARGIN;
    if (node.y < -MARGIN) node.y = height + MARGIN;
    else if (node.y > height + MARGIN) node.y = -MARGIN;
  }
}

export function linksOf(nodes, maxDistance = LINK_DISTANCE) {
  const links = [];
  const limit = maxDistance * maxDistance;
  for (let i = 0; i < nodes.length; i += 1) {
    for (let j = i + 1; j < nodes.length; j += 1) {
      const dx = nodes[i].x - nodes[j].x;
      const dy = nodes[i].y - nodes[j].y;
      const squared = dx * dx + dy * dy;
      if (squared < limit) {
        links.push({ a: nodes[i], b: nodes[j], strength: 1 - Math.sqrt(squared) / maxDistance });
      }
    }
  }
  return links;
}
