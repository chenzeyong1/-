// 配置模块定义：把 subsystem 映射成参考站那种 4 大模块
// 当前真实数据只有 VLAN + Interface，其余 2 个先占位

export interface ModuleDef {
  key: string;
  title: string;
  desc: string;
  subsystems: string[]; // 该模块包含哪些 subsystem
  enabled: boolean;
  comingSoon?: boolean;
}

export const MODULES: ModuleDef[] = [
  {
    key: 'basic',
    title: '基础配置',
    desc: '设备基本信息、接口配置、用户管理',
    subsystems: ['Interface'],
    enabled: true,
  },
  {
    key: 'l2',
    title: '二层技术-以太网交换',
    desc: 'VLAN、接口VLAN、STP、链路聚合',
    subsystems: ['VLAN'],
    enabled: true,
  },
  {
    key: 'l3',
    title: '三层技术-IP路由',
    desc: '静态路由、RIP、OSPF、默认路由',
    subsystems: [],
    enabled: false,
    comingSoon: true,
  },
  {
    key: 'acl',
    title: 'ACL和QoS',
    desc: '基本ACL、高级ACL、QoS策略',
    subsystems: [],
    enabled: false,
    comingSoon: true,
  },
];
