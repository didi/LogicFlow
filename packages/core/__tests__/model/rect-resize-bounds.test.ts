import LogicFlow, {
  BaseNodeModel,
  RectNode,
  RectNodeModel,
  handleResize,
} from '../../src'
import { ResizeControlIndex } from '../../src/view/Control'

describe('builtin rectangle resize bounds', () => {
  let lf: LogicFlow
  let host: HTMLDivElement

  beforeEach(() => {
    host = document.createElement('div')
    document.body.appendChild(host)
    lf = new LogicFlow({ container: host, width: 640, height: 480 })
  })

  afterEach(() => {
    lf.destroy()
    host.remove()
  })

  function resizeTo(node: BaseNodeModel, width: number, height: number) {
    const cancel = jest.fn()
    handleResize({
      deltaX: width - node.width,
      deltaY: height - node.height,
      index: ResizeControlIndex.RIGHT_BOTTOM,
      nodeModel: node,
      graphModel: lf.graphModel,
      cancelCallback: cancel,
    })
    return cancel
  }

  test.each([
    ['height', 100, 2400, 100, 1880],
    ['width', 2400, 80, 1880, 80],
    ['both axes', 2600, 2400, 1800, 1880],
  ])(
    'restores an accepted initial %s after shrinking below 2000',
    (_axis, width, height, shrunkWidth, shrunkHeight) => {
      lf.render({
        nodes: [
          {
            id: 'rect',
            type: 'rect',
            x: 100,
            y: 100,
            properties: { width, height },
          },
        ],
        edges: [],
      })
      const node = lf.getNodeModelById('rect')
      const resized = jest.fn()
      lf.on('node:resize', resized)
      expect(node).toBeInstanceOf(RectNodeModel)
      expect([node.width, node.height]).toEqual([width, height])

      expect(resizeTo(node, shrunkWidth, shrunkHeight)).not.toHaveBeenCalled()
      expect([node.width, node.height]).toEqual([shrunkWidth, shrunkHeight])
      expect(resizeTo(node, width, height)).not.toHaveBeenCalled()
      expect([node.width, node.height]).toEqual([width, height])
      expect(node.getData().properties).toMatchObject({ width, height })
      expect(resized).toHaveBeenCalledTimes(2)
      expect(resized.mock.calls[1][0]).toMatchObject({
        preData: { properties: { width: shrunkWidth, height: shrunkHeight } },
        data: { properties: { width, height } },
      })
    },
  )

  test('keeps the ordinary default ceiling and rejects sizes beyond it', () => {
    const node = lf.addNode({ type: 'rect', x: 100, y: 100 })
    const resized = jest.fn()
    lf.on('node:resize', resized)
    expect([
      node.minWidth,
      node.minHeight,
      node.maxWidth,
      node.maxHeight,
    ]).toEqual([30, 30, 2000, 2000])
    expect(resizeTo(node, 2000, 2000)).not.toHaveBeenCalled()
    const before = node.getData()
    expect(resizeTo(node, 2001, 2000)).toHaveBeenCalledTimes(1)
    expect(resizeTo(node, 2000, 2001)).toHaveBeenCalledTimes(1)
    expect(resizeTo(node, 29, 80)).toHaveBeenCalledTimes(1)
    expect(node.getData()).toEqual(before)
    expect(resized).toHaveBeenCalledTimes(1)
  })

  test('keeps an initially enlarged ceiling after repeated shrinks', () => {
    const node = lf.addNode({
      type: 'rect',
      x: 100,
      y: 100,
      properties: { width: 2400, height: 80 },
    })
    expect(resizeTo(node, 1600, 80)).not.toHaveBeenCalled()
    expect(resizeTo(node, 1200, 80)).not.toHaveBeenCalled()
    expect(resizeTo(node, 2400, 80)).not.toHaveBeenCalled()
    expect(node.width).toBe(2400)
    expect(resizeTo(node, 2401, 80)).toHaveBeenCalledTimes(1)
    expect(node.width).toBe(2400)
  })

  test.each([500, 2000])(
    'honors a custom rectangle ceiling of %i',
    (ceiling) => {
      class LimitedRectModel extends RectNodeModel {
        setAttributes() {
          super.setAttributes()
          this.maxWidth = ceiling
          this.maxHeight = ceiling
        }
      }
      lf.register({
        type: 'limited-rect',
        view: RectNode,
        model: LimitedRectModel,
      })
      const node = lf.addNode({
        type: 'limited-rect',
        x: 100,
        y: 100,
        properties: { width: 2400, height: 2400 },
      })
      expect([node.maxWidth, node.maxHeight]).toEqual([ceiling, ceiling])
      expect(resizeTo(node, 400, 400)).not.toHaveBeenCalled()
      expect(resizeTo(node, 2400, 2400)).toHaveBeenCalledTimes(1)
      expect([node.width, node.height]).toEqual([400, 400])
      expect([node.maxWidth, node.maxHeight]).toEqual([ceiling, ceiling])
    },
  )
})
