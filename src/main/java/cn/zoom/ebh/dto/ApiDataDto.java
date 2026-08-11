package cn.zoom.ebh.dto;

import lombok.Data;

import java.util.Date;

/**
 * @program: 极度真实还原大麦网高并发实战项目。 添加 阿星不是程序员 微信，添加时备注 大麦 来获取项目的完整资料 
 * @description: api调用记录 接受参数
 * @author: 阿星不是程序员
 **/
@Data
public class ApiDataDto {
    
    /** 唯一ID（雪花算法生成） */
    private Long id;
    
    /** 请求头版本 */
    private String headVersion;
    
    /** API请求IP地址 */
    private String apiAddress;
    
    /** HTTP请求方法（GET/POST/PUT/DELETE等） */
    private String apiMethod;
    
    /** API请求体内容 */
    private String apiBody;
    
    /** API请求参数 */
    private String apiParams;
    
    /** API请求路径 */
    private String apiUrl;
    
    /** 创建时间 */
    private Date createTime;
    
    /** 状态 */
    private Integer status;
    
    /** 调用日期时间（格式：yyyy-MM-dd） */
    private String callDayTime;
    
    /** 调用小时时间（格式：yyyy-MM-dd HH） */
    private String callHourTime;
    
    /** 调用分钟时间（格式：yyyy-MM-dd HH:mm） */
    private String callMinuteTime;
    
    /** 调用秒时间（格式：yyyy-MM-dd HH:mm:ss） */
    private String callSecondTime;
    
    /** 规则类型（1=普通规则触发，2=深度规则触发） */
    private Integer type;
    
}
